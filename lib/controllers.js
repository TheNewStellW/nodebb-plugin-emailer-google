'use strict';

const winston = require.main.require('winston');
const nconf = require.main.require('nconf');

const settings = require('./settings');
const transport = require('./transport');
const oauth = require('./oauth');
const sendLog = require('./send-log');
const { ACP_ROUTE, AUTH_MODE, OAUTH_STATE_TTL_MS } = require('./constants');

const SESSION_STATE_KEY = 'googleEmailerOauthState';

async function renderAdmin(_req, res) {
	res.render('admin/plugins/emailer-google', {
		title: 'Emailer (Google)',
		redirectUri: oauth.redirectUri(),
	});
}

async function status(req, res) {
	const s = await settings.load();
	const out = { authMode: s.authMode || AUTH_MODE.OAUTH };
	if (out.authMode === AUTH_MODE.SERVICE_ACCOUNT) {
		out.configured = !!(s.serviceAccountJson && s.impersonationEmail);
		out.connectedAs = s.impersonationEmail || null;
	} else {
		out.configured = !!(s.clientId && s.clientSecret && s.refreshToken && s.accountAddress);
		out.connectedAs = s.connectedEmail || s.accountAddress || null;
		out.tokenAcquiredAt = s.tokenAcquiredAt || null;
	}
	res.json(out);
}

async function oauthStart(req, res) {
	const s = await settings.load();
	if (!s.clientId || !s.clientSecret) {
		return res.status(400).send('Save Client ID and Client Secret first, then click Connect.');
	}
	const state = oauth.makeState();
	if (!req.session) {
		winston.warn('[emailer-google] no session available; OAuth state cannot be persisted across redirect');
		return res.status(500).send('Session unavailable; cannot start OAuth flow.');
	}
	req.session[SESSION_STATE_KEY] = { state, createdAt: Date.now() };
	const url = oauth.buildAuthUrl({
		clientId: s.clientId,
		clientSecret: s.clientSecret,
		state,
		loginHint: s.accountAddress || undefined,
	});
	res.redirect(url);
}

async function oauthCallback(req, res) {
	const stored = req.session && req.session[SESSION_STATE_KEY];
	if (req.session) delete req.session[SESSION_STATE_KEY];
	const queryState = String(req.query.state || '');
	const code = String(req.query.code || '');
	if (!stored || !stored.state || stored.state !== queryState) {
		return failCallback(res, 'OAuth state mismatch — please retry from the plugin page.');
	}
	if (Date.now() - stored.createdAt > OAUTH_STATE_TTL_MS) {
		return failCallback(res, 'OAuth flow timed out — please retry.');
	}
	if (req.query.error) {
		return failCallback(res, `Google returned an error: ${req.query.error}`);
	}
	if (!code) {
		return failCallback(res, 'Google did not return an authorization code.');
	}
	const s = await settings.load();
	let tokens;
	try {
		tokens = await oauth.exchangeCode({
			clientId: s.clientId,
			clientSecret: s.clientSecret,
			code,
		});
	} catch (err) {
		winston.error(`[emailer-google] OAuth code exchange failed: ${err.message}`);
		return failCallback(res, `Code exchange failed: ${err.message}`);
	}
	if (!tokens.refresh_token) {
		return failCallback(res, 'Google did not return a refresh token. Revoke prior consent at https://myaccount.google.com/permissions and retry.');
	}
	const patch = {
		refreshToken: tokens.refresh_token,
		tokenAcquiredAt: Date.now(),
	};
	if (tokens.email) {
		patch.connectedEmail = tokens.email;
		if (!s.accountAddress) patch.accountAddress = tokens.email;
	}
	await settings.patch(patch);
	await transport.invalidate();
	const base = (nconf.get('relative_path') || '') + ACP_ROUTE;
	res.redirect(`${base}?connected=1`);
}

function failCallback(res, message) {
	const base = (nconf.get('relative_path') || '') + ACP_ROUTE;
	const q = encodeURIComponent(message);
	return res.redirect(`${base}?error=${q}`);
}

async function oauthDisconnect(req, res) {
	await settings.patch({
		refreshToken: '',
		connectedEmail: '',
		tokenAcquiredAt: '',
	});
	await transport.invalidate();
	res.json({ ok: true });
}

async function testSend(req, res) {
	const to = String((req.body && req.body.to) || '').trim();
	if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
		return res.status(400).json({ ok: false, error: 'invalid recipient address' });
	}
	let t;
	let s;
	try {
		t = await transport.get();
		s = await settings.load();
	} catch (err) {
		winston.warn(`[emailer-google] test send: transport build failed: ${err.message}`);
		await sendLog.append({
			ts: Date.now(),
			to,
			template: '__test__',
			success: false,
			error: `transport build failed: ${err.message}`,
		});
		return res.status(400).json({ ok: false, error: `transport build failed: ${err.message}` });
	}
	if (!t) {
		return res.status(400).json({ ok: false, error: 'plugin is not configured' });
	}
	const fromAddr = s.connectedEmail || s.accountAddress || s.impersonationEmail;
	try {
		const info = await t.sendMail({
			from: fromAddr,
			to,
			subject: 'NodeBB · Emailer (Google) test message',
			text: 'This is a test message from the NodeBB Emailer (Google) plugin. If you received this, your configuration is working.',
		});
		await sendLog.append({
			ts: Date.now(),
			to,
			template: '__test__',
			success: true,
			messageId: info.messageId || null,
		});
		res.json({ ok: true, messageId: info.messageId || null, response: info.response || null });
	} catch (err) {
		await sendLog.append({
			ts: Date.now(),
			to,
			template: '__test__',
			success: false,
			error: err.message,
		});
		winston.warn(`[emailer-google] test send failed: ${err.message}`);
		res.status(500).json({ ok: false, error: err.message });
	}
}

async function logList(req, res) {
	const limit = Math.min(parseInt(req.query.limit, 10) || 50, 200);
	const entries = await sendLog.fetch(limit);
	res.json({ entries });
}

async function logClear(req, res) {
	await sendLog.clear();
	res.json({ ok: true });
}

module.exports = {
	renderAdmin,
	status,
	oauthStart,
	oauthCallback,
	oauthDisconnect,
	testSend,
	logList,
	logClear,
};

'use strict';

const crypto = require('crypto');
const { GMAIL_SCOPE, ACP_ROUTE } = require('./constants');

function create(deps = {}) {
	let _OAuth2Client = deps.OAuth2Client;
	function getOAuth2Client() {
		if (!_OAuth2Client) _OAuth2Client = require('google-auth-library').OAuth2Client;
		return _OAuth2Client;
	}
	let _nconf = deps.nconf;
	function nconf() {
		if (!_nconf) _nconf = require.main.require('nconf');
		return _nconf;
	}
	const randomBytes = deps.randomBytes || crypto.randomBytes;

	function redirectUri() {
		const base = (nconf().get('url') || '').replace(/\/+$/, '');
		return `${base}${ACP_ROUTE}/oauth/callback`;
	}

	function makeState() {
		return randomBytes(32).toString('hex');
	}

	function buildAuthUrl({ clientId, clientSecret, state, loginHint } = {}) {
		if (!clientId || !clientSecret) {
			throw new Error('clientId and clientSecret required to start OAuth flow');
		}
		const client = new (getOAuth2Client())(clientId, clientSecret, redirectUri());
		const opts = {
			access_type: 'offline',
			prompt: 'consent',
			scope: [GMAIL_SCOPE, 'openid', 'email'],
			state,
		};
		if (loginHint) opts.login_hint = loginHint;
		return client.generateAuthUrl(opts);
	}

	async function exchangeCode({ clientId, clientSecret, code }) {
		if (!code) throw new Error('missing authorization code');
		const client = new (getOAuth2Client())(clientId, clientSecret, redirectUri());
		const { tokens } = await client.getToken(code);
		const result = {
			refresh_token: tokens.refresh_token || null,
			access_token: tokens.access_token || null,
			expiry_date: tokens.expiry_date || null,
			scope: tokens.scope || null,
			id_token: tokens.id_token || null,
			email: null,
		};
		if (tokens.id_token) {
			try {
				const payload = decodeIdToken(tokens.id_token);
				if (payload && payload.email) result.email = payload.email;
			} catch { /* non-fatal */ }
		}
		return result;
	}

	function decodeIdToken(idToken) {
		const parts = idToken.split('.');
		if (parts.length < 2) return null;
		const json = Buffer.from(parts[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
		return JSON.parse(json);
	}

	return { redirectUri, makeState, buildAuthUrl, exchangeCode, _decodeIdToken: decodeIdToken };
}

module.exports = create();
module.exports.create = create;

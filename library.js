'use strict';

const winston = require.main.require('winston');

const transport = require('./lib/transport');
const sendLog = require('./lib/send-log');
const routes = require('./lib/routes');
const { SETTINGS_HASH, ACP_NAV_LABEL } = require('./lib/constants');

const Emailer = module.exports;

Emailer.init = async (params) => {
	routes.register(params.router, params.middleware);
	try {
		await transport.preload();
	} catch (err) {
		winston.warn(`[emailer-google] transport preload failed (continuing): ${err.message}`);
	}
};

Emailer.addAdminNavigation = async (header) => {
	header.plugins.push({
		route: '/plugins/emailer-google',
		icon: 'fa-envelope',
		name: ACP_NAV_LABEL,
	});
	return header;
};

Emailer.send = async (data) => {
	let t;
	try {
		t = await transport.get();
	} catch (err) {
		await sendLog.append({
			ts: Date.now(),
			to: data.to,
			template: data.template,
			success: false,
			error: `transport build failed: ${err.message}`,
		});
		winston.error(`[emailer-google] transport build failed: ${err.message}`);
		throw err;
	}
	if (!t) {
		const err = new Error('[emailer-google] not configured');
		await sendLog.append({
			ts: Date.now(),
			to: data.to,
			template: data.template,
			success: false,
			error: err.message,
		});
		throw err;
	}
	const fromHeader = data.from_name ? `"${escapeQuotes(data.from_name)}" <${data.from}>` : data.from;
	try {
		const info = await t.sendMail({
			from: fromHeader,
			to: data.to,
			subject: data.subject,
			html: data.html,
			text: data.plaintext,
			headers: data.headers,
		});
		await sendLog.append({
			ts: Date.now(),
			to: data.to,
			template: data.template,
			success: true,
			messageId: info.messageId || null,
		});
		winston.verbose(`[emailer-google] sent '${data.template}' to ${data.to} (uid ${data.uid})`);
		return data;
	} catch (err) {
		await sendLog.append({
			ts: Date.now(),
			to: data.to,
			template: data.template,
			success: false,
			error: err.message,
		});
		winston.error(`[emailer-google] send failed for '${data.template}' to ${data.to}: ${err.message}`);
		// Invalidate the transport on auth errors so the next send rebuilds with a fresh token.
		if (/invalid_grant|unauthorized|invalid credentials/i.test(err.message)) {
			await transport.invalidate();
		}
		throw err;
	}
};

Emailer.onSettingsChange = async ({ plugin } = {}) => {
	if (plugin === SETTINGS_HASH) {
		await transport.invalidate();
	}
};

function escapeQuotes(s) {
	return String(s).replace(/"/g, '\\"');
}

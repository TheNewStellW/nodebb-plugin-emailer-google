'use strict';

const { AUTH_MODE } = require('./constants');

function create(deps = {}) {
	const Nodemailer = deps.Nodemailer || require('nodemailer');
	const settings = deps.settings || require('./settings');
	const serviceAccount = deps.serviceAccount || require('./service-account');

	let cached = null;

	async function build() {
		const s = await settings.load();
		if (s.authMode === AUTH_MODE.SERVICE_ACCOUNT) {
			if (!s.serviceAccountJson || !s.impersonationEmail) return null;
			const accessToken = await serviceAccount.getAccessToken(s);
			return Nodemailer.createTransport({
				service: 'Gmail',
				auth: {
					type: 'OAuth2',
					user: s.impersonationEmail,
					accessToken,
				},
			});
		}
		if (!s.clientId || !s.clientSecret || !s.refreshToken || !s.accountAddress) {
			return null;
		}
		return Nodemailer.createTransport({
			service: 'Gmail',
			auth: {
				type: 'OAuth2',
				user: s.accountAddress,
				clientId: s.clientId,
				clientSecret: s.clientSecret,
				refreshToken: s.refreshToken,
			},
		});
	}

	async function preload() {
		cached = await build();
		return cached;
	}

	async function get() {
		if (!cached) cached = await build();
		return cached;
	}

	async function invalidate() {
		cached = null;
		serviceAccount.clearCache();
	}

	return { build, preload, get, invalidate };
}

module.exports = create();
module.exports.create = create;

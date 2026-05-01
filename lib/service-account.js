'use strict';

const { GMAIL_SCOPE, TOKEN_REFRESH_LEEWAY_MS } = require('./constants');

function create(deps = {}) {
	const JWT = deps.JWT || require('google-auth-library').JWT;
	const now = deps.now || (() => Date.now());

	let cached = null;

	async function getAccessToken(s) {
		if (cached && cached.expiresAt - TOKEN_REFRESH_LEEWAY_MS > now()) {
			return cached.token;
		}
		if (!s || !s.serviceAccountJson || !s.impersonationEmail) {
			throw new Error('service account not configured');
		}
		let key;
		try {
			key = JSON.parse(s.serviceAccountJson);
		} catch (e) {
			throw new Error(`service account JSON is not valid JSON: ${e.message}`);
		}
		if (!key.client_email || !key.private_key) {
			throw new Error('service account JSON missing client_email or private_key');
		}
		const client = new JWT({
			email: key.client_email,
			key: key.private_key,
			scopes: [GMAIL_SCOPE],
			subject: s.impersonationEmail,
		});
		const result = await client.getAccessToken();
		const token = result.token || (result.res && result.res.data && result.res.data.access_token);
		const expiresInSec = (result.res && result.res.data && result.res.data.expires_in) || 3500;
		if (!token) throw new Error('service account did not return an access token');
		cached = { token, expiresAt: now() + expiresInSec * 1000 };
		return token;
	}

	function clearCache() {
		cached = null;
	}

	function _peekCache() {
		return cached ? { ...cached } : null;
	}

	return { getAccessToken, clearCache, _peekCache };
}

module.exports = create();
module.exports.create = create;

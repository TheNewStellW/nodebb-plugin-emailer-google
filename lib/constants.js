'use strict';

module.exports = {
	PLUGIN_ID: 'nodebb-plugin-emailer-google',
	SETTINGS_HASH: 'emailer-google',
	ACP_ROUTE: '/admin/plugins/emailer-google',
	ACP_NAV_LABEL: 'Emailer (Google)',
	AUTH_MODE: {
		OAUTH: 'oauth',
		SERVICE_ACCOUNT: 'service_account',
	},
	GMAIL_SCOPE: 'https://mail.google.com/',
	LOG_KEY: 'plugin:emailer-google:sendlog',
	LOG_MAX: 50,
	OAUTH_STATE_TTL_MS: 5 * 60 * 1000,
	TOKEN_REFRESH_LEEWAY_MS: 60 * 1000,
};

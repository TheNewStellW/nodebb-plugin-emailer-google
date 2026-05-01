'use strict';

const controllers = require('./controllers');
const { ACP_ROUTE } = require('./constants');

function register(router, middleware) {
	const apiBase = `/api${ACP_ROUTE}`;

	// Admin page (HTML chrome via buildHeader) and its mirror API endpoint
	router.get(ACP_ROUTE, middleware.admin.buildHeader, controllers.renderAdmin);
	router.get(apiBase, controllers.renderAdmin);

	// Live status JSON (polled by frontend for the badge)
	router.get(`${apiBase}/status`, controllers.status);

	// OAuth web flow — admin-protected via /admin/* prefix
	router.get(`${ACP_ROUTE}/oauth/start`, controllers.oauthStart);
	router.get(`${ACP_ROUTE}/oauth/callback`, controllers.oauthCallback);
	router.post(`${apiBase}/oauth/disconnect`, controllers.oauthDisconnect);

	// Test send + log management
	router.post(`${apiBase}/test-send`, controllers.testSend);
	router.get(`${apiBase}/log`, controllers.logList);
	router.delete(`${apiBase}/log`, controllers.logClear);
}

module.exports = { register };

'use strict';

const { SETTINGS_HASH, AUTH_MODE } = require('./constants');

function create(deps = {}) {
	let _Meta = deps.Meta;
	function meta() {
		if (!_Meta) _Meta = require.main.require('./src/meta');
		return _Meta;
	}

	async function load() {
		const raw = await meta().settings.get(SETTINGS_HASH);
		const s = raw && typeof raw === 'object' ? { ...raw } : {};
		if (!s.authMode) s.authMode = AUTH_MODE.OAUTH;
		return s;
	}

	async function save(values) {
		return meta().settings.set(SETTINGS_HASH, values);
	}

	async function patch(partial) {
		const current = (await meta().settings.get(SETTINGS_HASH)) || {};
		return meta().settings.set(SETTINGS_HASH, { ...current, ...partial });
	}

	return { load, save, patch };
}

module.exports = create();
module.exports.create = create;

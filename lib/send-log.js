'use strict';

const { LOG_KEY, LOG_MAX } = require('./constants');

function create(deps = {}) {
	let _db = deps.db;
	function db() {
		if (!_db) _db = require.main.require('./src/database');
		return _db;
	}

	async function append(entry) {
		const value = JSON.stringify(entry);
		await db().listPrepend(LOG_KEY, value);
		await db().listTrim(LOG_KEY, 0, LOG_MAX - 1);
	}

	async function fetch(limit = LOG_MAX) {
		const raw = await db().getListRange(LOG_KEY, 0, Math.max(0, limit - 1));
		const out = [];
		for (const s of raw) {
			try { out.push(JSON.parse(s)); } catch { /* skip corrupted */ }
		}
		return out;
	}

	async function clear() {
		await db().delete(LOG_KEY);
	}

	return { append, fetch, clear };
}

module.exports = create();
module.exports.create = create;

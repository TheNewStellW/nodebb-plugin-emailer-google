'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');

const { create } = require('../lib/send-log');
const { LOG_KEY, LOG_MAX } = require('../lib/constants');

function fakeDb() {
	const lists = new Map();
	return {
		_lists: lists,
		async listPrepend(key, value) {
			if (!lists.has(key)) lists.set(key, []);
			lists.get(key).unshift(value);
		},
		async listTrim(key, start, stop) {
			if (!lists.has(key)) return;
			const arr = lists.get(key);
			lists.set(key, arr.slice(start, stop + 1));
		},
		async getListRange(key, start, stop) {
			if (!lists.has(key)) return [];
			return lists.get(key).slice(start, stop + 1);
		},
		async delete(key) {
			lists.delete(key);
		},
	};
}

test('send-log: append + fetch returns newest-first', async () => {
	const db = fakeDb();
	const log = create({ db });
	await log.append({ ts: 1, to: 'a@x.com', success: true });
	await log.append({ ts: 2, to: 'b@x.com', success: false, error: 'oops' });
	const entries = await log.fetch();
	assert.equal(entries.length, 2);
	assert.equal(entries[0].to, 'b@x.com');
	assert.equal(entries[1].to, 'a@x.com');
});

test('send-log: trims to LOG_MAX entries', async () => {
	const db = fakeDb();
	const log = create({ db });
	for (let i = 0; i < LOG_MAX + 25; i += 1) {
		await log.append({ ts: i, to: `u${i}@x.com`, success: true });
	}
	const entries = await log.fetch(LOG_MAX + 50);
	assert.equal(entries.length, LOG_MAX);
	assert.equal(entries[0].ts, LOG_MAX + 24);
});

test('send-log: clear empties the list', async () => {
	const db = fakeDb();
	const log = create({ db });
	await log.append({ ts: 1, to: 'a', success: true });
	await log.clear();
	assert.deepEqual(await log.fetch(), []);
	assert.equal(db._lists.has(LOG_KEY), false);
});

test('send-log: fetch limit respects requested count', async () => {
	const db = fakeDb();
	const log = create({ db });
	for (let i = 0; i < 10; i += 1) {
		await log.append({ ts: i, to: `u${i}`, success: true });
	}
	const entries = await log.fetch(3);
	assert.equal(entries.length, 3);
	assert.equal(entries[0].ts, 9);
	assert.equal(entries[2].ts, 7);
});

test('send-log: fetch returns [] on empty log', async () => {
	const db = fakeDb();
	const log = create({ db });
	assert.deepEqual(await log.fetch(), []);
});

test('send-log: fetch skips corrupted entries', async () => {
	const db = fakeDb();
	const log = create({ db });
	await db.listPrepend(LOG_KEY, 'not json');
	await log.append({ ts: 5, to: 'ok@x.com', success: true });
	const entries = await log.fetch();
	assert.equal(entries.length, 1);
	assert.equal(entries[0].to, 'ok@x.com');
});

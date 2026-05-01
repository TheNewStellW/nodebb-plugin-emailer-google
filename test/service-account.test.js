'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');

const { create } = require('../lib/service-account');

const VALID_KEY_JSON = JSON.stringify({
	client_email: 'svc@project.iam.gserviceaccount.com',
	private_key: '-----BEGIN PRIVATE KEY-----\nfake\n-----END PRIVATE KEY-----\n',
});

function fakeJWTFactory(token, expiresIn) {
	let constructed = 0;
	class FakeJWT {
		constructor(opts) { this.opts = opts; constructed += 1; }
		async getAccessToken() {
			return { token, res: { data: { access_token: token, expires_in: expiresIn } } };
		}
	}
	FakeJWT.constructed = () => constructed;
	return FakeJWT;
}

test('service-account: mints token via JWT and caches it', async () => {
	const FakeJWT = fakeJWTFactory('TOKEN-1', 3600);
	let now = 1_000_000;
	const sa = create({ JWT: FakeJWT, now: () => now });
	const t1 = await sa.getAccessToken({
		serviceAccountJson: VALID_KEY_JSON,
		impersonationEmail: 'user@workspace.com',
	});
	assert.equal(t1, 'TOKEN-1');
	assert.equal(FakeJWT.constructed(), 1);

	// Within cache window — no new JWT
	now += 60_000;
	const t2 = await sa.getAccessToken({
		serviceAccountJson: VALID_KEY_JSON,
		impersonationEmail: 'user@workspace.com',
	});
	assert.equal(t2, 'TOKEN-1');
	assert.equal(FakeJWT.constructed(), 1);
});

test('service-account: refreshes after expiry leeway elapses', async () => {
	let issued = 0;
	class FakeJWT {
		constructor(opts) { this.opts = opts; issued += 1; }
		async getAccessToken() {
			return { token: 'TOKEN-' + issued, res: { data: { access_token: 'TOKEN-' + issued, expires_in: 100 } } };
		}
	}
	let now = 0;
	const sa = create({ JWT: FakeJWT, now: () => now });
	await sa.getAccessToken({ serviceAccountJson: VALID_KEY_JSON, impersonationEmail: 'a@b.com' });
	assert.equal(issued, 1);
	now = 50_000;	// well past expiry (which was 100s = 100_000ms)
	await sa.getAccessToken({ serviceAccountJson: VALID_KEY_JSON, impersonationEmail: 'a@b.com' });
	assert.equal(issued, 2);
});

test('service-account: clearCache forces re-mint', async () => {
	let issued = 0;
	class FakeJWT {
		constructor() { issued += 1; }
		async getAccessToken() { return { token: 'X', res: { data: { expires_in: 3600 } } }; }
	}
	const sa = create({ JWT: FakeJWT, now: () => 0 });
	await sa.getAccessToken({ serviceAccountJson: VALID_KEY_JSON, impersonationEmail: 'a@b.com' });
	sa.clearCache();
	await sa.getAccessToken({ serviceAccountJson: VALID_KEY_JSON, impersonationEmail: 'a@b.com' });
	assert.equal(issued, 2);
});

test('service-account: rejects invalid JSON', async () => {
	const sa = create({ JWT: fakeJWTFactory('x', 3600), now: () => 0 });
	await assert.rejects(
		sa.getAccessToken({ serviceAccountJson: 'not json', impersonationEmail: 'a@b.com' }),
		/not valid JSON/
	);
});

test('service-account: rejects when key missing required fields', async () => {
	const sa = create({ JWT: fakeJWTFactory('x', 3600), now: () => 0 });
	await assert.rejects(
		sa.getAccessToken({ serviceAccountJson: '{"client_email":"a"}', impersonationEmail: 'a@b.com' }),
		/missing client_email or private_key/
	);
});

test('service-account: rejects when settings absent', async () => {
	const sa = create({ JWT: fakeJWTFactory('x', 3600), now: () => 0 });
	await assert.rejects(sa.getAccessToken({}), /not configured/);
});

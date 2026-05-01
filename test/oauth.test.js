'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');

const { create } = require('../lib/oauth');
const { GMAIL_SCOPE } = require('../lib/constants');

class FakeOAuth2Client {
	constructor(clientId, clientSecret, redirectUri) {
		this.clientId = clientId;
		this.clientSecret = clientSecret;
		this.redirectUri = redirectUri;
		FakeOAuth2Client.last = this;
	}
	generateAuthUrl(opts) {
		this.lastAuthOpts = opts;
		const params = new URLSearchParams({
			client_id: this.clientId,
			redirect_uri: this.redirectUri,
			access_type: opts.access_type,
			prompt: opts.prompt,
			scope: Array.isArray(opts.scope) ? opts.scope.join(' ') : opts.scope,
			state: opts.state,
		});
		if (opts.login_hint) params.set('login_hint', opts.login_hint);
		return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
	}
	async getToken(code) {
		this.lastCode = code;
		if (code === 'BAD') throw new Error('bad code');
		return {
			tokens: {
				refresh_token: 'rt-' + code,
				access_token: 'at-' + code,
				expiry_date: 1700000000000,
				scope: GMAIL_SCOPE,
				id_token: makeIdToken({ email: 'user@example.com' }),
			},
		};
	}
}

function makeIdToken(payload) {
	const header = Buffer.from('{"alg":"none"}').toString('base64url');
	const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
	return `${header}.${body}.`;
}

const fakeNconf = { get: (k) => (k === 'url' ? 'https://forum.example.com' : null) };
const fakeRandom = () => Buffer.from('a'.repeat(32));

test('oauth: redirectUri uses nconf url + ACP route', () => {
	const o = create({ OAuth2Client: FakeOAuth2Client, nconf: fakeNconf, randomBytes: fakeRandom });
	assert.equal(o.redirectUri(), 'https://forum.example.com/admin/plugins/emailer-google/oauth/callback');
});

test('oauth: makeState returns a 64-char hex string', () => {
	const o = create({ OAuth2Client: FakeOAuth2Client, nconf: fakeNconf, randomBytes: fakeRandom });
	const s = o.makeState();
	assert.match(s, /^[0-9a-f]{64}$/);
});

test('oauth: buildAuthUrl includes required params', () => {
	const o = create({ OAuth2Client: FakeOAuth2Client, nconf: fakeNconf, randomBytes: fakeRandom });
	const url = o.buildAuthUrl({ clientId: 'cid', clientSecret: 'sec', state: 'STATE', loginHint: 'hint@x.com' });
	assert.match(url, /client_id=cid/);
	assert.match(url, /access_type=offline/);
	assert.match(url, /prompt=consent/);
	assert.match(url, /state=STATE/);
	assert.match(url, /login_hint=hint%40x\.com/);
	assert.ok(url.includes(encodeURIComponent(GMAIL_SCOPE)));
});

test('oauth: buildAuthUrl rejects missing credentials', () => {
	const o = create({ OAuth2Client: FakeOAuth2Client, nconf: fakeNconf, randomBytes: fakeRandom });
	assert.throws(() => o.buildAuthUrl({ state: 's' }), /clientId and clientSecret required/);
});

test('oauth: exchangeCode returns flattened token shape with decoded email', async () => {
	const o = create({ OAuth2Client: FakeOAuth2Client, nconf: fakeNconf, randomBytes: fakeRandom });
	const tokens = await o.exchangeCode({ clientId: 'cid', clientSecret: 'sec', code: 'GOOD' });
	assert.equal(tokens.refresh_token, 'rt-GOOD');
	assert.equal(tokens.access_token, 'at-GOOD');
	assert.equal(tokens.email, 'user@example.com');
});

test('oauth: exchangeCode propagates upstream errors', async () => {
	const o = create({ OAuth2Client: FakeOAuth2Client, nconf: fakeNconf, randomBytes: fakeRandom });
	await assert.rejects(o.exchangeCode({ clientId: 'cid', clientSecret: 'sec', code: 'BAD' }), /bad code/);
});

test('oauth: exchangeCode rejects without code', async () => {
	const o = create({ OAuth2Client: FakeOAuth2Client, nconf: fakeNconf, randomBytes: fakeRandom });
	await assert.rejects(o.exchangeCode({ clientId: 'cid', clientSecret: 'sec' }), /missing authorization code/);
});

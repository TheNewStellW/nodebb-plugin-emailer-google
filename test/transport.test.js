'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');

const { create } = require('../lib/transport');
const { AUTH_MODE } = require('../lib/constants');

function fakeNodemailer() {
	const calls = [];
	return {
		calls,
		createTransport(opts) {
			calls.push(opts);
			return { __isFake: true, opts };
		},
	};
}

function fakeSettings(values) {
	return { load: async () => ({ authMode: AUTH_MODE.OAUTH, ...values }) };
}

function fakeServiceAccount(token) {
	const calls = [];
	return {
		calls,
		async getAccessToken(s) { calls.push(s); return token; },
		clearCache() {},
	};
}

test('transport: builds OAuth-mode transport when settings are complete', async () => {
	const Nodemailer = fakeNodemailer();
	const t = create({
		Nodemailer,
		settings: fakeSettings({
			clientId: 'cid', clientSecret: 'sec', refreshToken: 'rt', accountAddress: 'a@b.com',
		}),
		serviceAccount: fakeServiceAccount('unused'),
	});
	const transporter = await t.build();
	assert.equal(transporter.__isFake, true);
	assert.equal(Nodemailer.calls.length, 1);
	const opts = Nodemailer.calls[0];
	assert.equal(opts.service, 'Gmail');
	assert.equal(opts.auth.type, 'OAuth2');
	assert.equal(opts.auth.user, 'a@b.com');
	assert.equal(opts.auth.clientId, 'cid');
	assert.equal(opts.auth.clientSecret, 'sec');
	assert.equal(opts.auth.refreshToken, 'rt');
});

test('transport: returns null when OAuth settings incomplete', async () => {
	const t = create({
		Nodemailer: fakeNodemailer(),
		settings: fakeSettings({ clientId: 'cid' }),
		serviceAccount: fakeServiceAccount('x'),
	});
	assert.equal(await t.build(), null);
});

test('transport: builds service-account transport with minted access token', async () => {
	const Nodemailer = fakeNodemailer();
	const sa = fakeServiceAccount('mint-me');
	const t = create({
		Nodemailer,
		settings: fakeSettings({
			authMode: AUTH_MODE.SERVICE_ACCOUNT,
			serviceAccountJson: '{}',
			impersonationEmail: 'svc@workspace.com',
		}),
		serviceAccount: sa,
	});
	const transporter = await t.build();
	assert.equal(transporter.__isFake, true);
	assert.equal(sa.calls.length, 1);
	const opts = Nodemailer.calls[0];
	assert.equal(opts.auth.type, 'OAuth2');
	assert.equal(opts.auth.user, 'svc@workspace.com');
	assert.equal(opts.auth.accessToken, 'mint-me');
	assert.equal(opts.auth.refreshToken, undefined);
});

test('transport: returns null when service-account settings incomplete', async () => {
	const t = create({
		Nodemailer: fakeNodemailer(),
		settings: fakeSettings({ authMode: AUTH_MODE.SERVICE_ACCOUNT, serviceAccountJson: '{}' }),
		serviceAccount: fakeServiceAccount('x'),
	});
	assert.equal(await t.build(), null);
});

test('transport: invalidate forces rebuild on next get()', async () => {
	const Nodemailer = fakeNodemailer();
	const t = create({
		Nodemailer,
		settings: fakeSettings({
			clientId: 'cid', clientSecret: 'sec', refreshToken: 'rt', accountAddress: 'a@b.com',
		}),
		serviceAccount: fakeServiceAccount('x'),
	});
	await t.preload();
	await t.get();
	assert.equal(Nodemailer.calls.length, 1, 'cached transport should be reused');
	await t.invalidate();
	await t.get();
	assert.equal(Nodemailer.calls.length, 2, 'invalidate should force rebuild');
});

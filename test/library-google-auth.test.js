import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { Readable } from 'node:stream';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import { createGoogleReviewerAuth, googleLocalOrigin } from '../library-google-auth.mjs';
import { createLibraryReviewHandler, createLibraryReviewStore } from '../library-review-server.mjs';

const issuer = 'https://accounts.google.com';
const cli = fileURLToPath(new URL('../scripts/library-review-permission.mjs', import.meta.url));
const authPath = '/auth/google/';
const reviewPath = '/api/library/review';
const owner = '101234567890';
const other = '111234567890';
const { privateKey, publicKey } = await generateKeyPair('RS256');
const keys = createLocalJWKSet({ keys: [{ ...await exportJWK(publicKey), kid: 'test-signing-key' }] });
const candidate = { id: 'test:google-review', name: 'Quán thử Google', address: '10 Hàng Cá, Hà Nội',
  sources: [{ url: 'https://example.invalid/menu', supports: ['name', 'address'] }] };

async function call(handle, url, { method = 'GET', cookie, origin = googleLocalOrigin, body, host = 'localhost:3000' } = {}) {
  const request = Object.assign(Readable.from(body ? [Buffer.from(JSON.stringify(body))] : []), {
    url, method, socket: { remoteAddress: '127.0.0.1' },
    headers: { host, origin, cookie, 'content-type': 'application/json' },
  });
  const headers = {};
  let status, payload;
  const response = {
    setHeader(name, value) { headers[name.toLowerCase()] = value; },
    writeHead(code, values = {}) {
      status = code;
      for (const [name, value] of Object.entries(values)) this.setHeader(name, value);
      return this;
    },
    end(value) { payload = value; },
  };
  await handle(request, response, url.split('?')[0]);
  return { status, headers, body: payload && JSON.parse(payload) };
}

const cookieValue = (encoded) => encoded.split(';')[0];
const consentParams = (location) => new URL(location).searchParams;

async function setup(t, ownerId = owner) {
  const directory = await mkdtemp(join(tmpdir(), 'nonla-google-review-'));
  const env = {
    NONLA_LIBRARY_DB: join(directory, 'shared.sqlite'), NONLA_GOOGLE_OWNER_SUB: ownerId,
    NONLA_GOOGLE_CLIENT_ID: 'fake-google-client', NONLA_GOOGLE_CLIENT_SECRET: 'fake-google-secret',
  };
  let now = 1796420000000;
  let tokenReply;
  const exchanges = [];
  const auth = createGoogleReviewerAuth(env, {
    keys, now: () => now,
    fetcher: async (url, options) => {
      assert.equal(url, 'https://oauth2.googleapis.com/token');
      exchanges.push(options.body);
      return Response.json({ id_token: tokenReply });
    },
  });
  const store = createLibraryReviewStore(env.NONLA_LIBRARY_DB);
  t.after(async () => {
    auth.close();
    store.close();
    await rm(directory, { recursive: true, force: true });
  });
  const review = createLibraryReviewHandler(store, { authenticate: auth.authenticate, origin: googleLocalOrigin });
  const start = () => call(auth.handle, authPath + 'login', { method: 'POST' });
  const finish = async (login, subject, changes = {}, signingKey = privateKey) => {
    const params = consentParams(login.headers.location);
    const second = Math.floor(now / 1000);
    tokenReply = await new SignJWT({ iss: issuer, sub: subject, aud: env.NONLA_GOOGLE_CLIENT_ID,
      nonce: params.get('nonce'), iat: second, exp: second + 300, ...changes })
      .setProtectedHeader({ alg: 'RS256', kid: 'test-signing-key' }).sign(signingKey);
    return call(auth.handle, authPath + 'callback?code=fake-code&state=' + params.get('state'),
      { cookie: cookieValue(login.headers['set-cookie'][0]) });
  };
  const admin = (action, subject) => spawnSync(process.execPath, [cli, action, subject], {
    env: { ...process.env, ...env }, encoding: 'utf8',
  });
  return { auth, start, finish, exchanges, admin, env, store, review, step: (milliseconds) => { now += milliseconds; } };
}

test('2.5 · verified Google sessions start read-only; terminal grants only Thịnh and revokes without renewing the cookie', async (t) => {
  const ctx = await setup(t);
  assert.equal(ctx.admin('grant', owner).status, 1, 'owner must first log in');
  const input = { batch: { version: 1, candidates: [candidate] }, selections: [[candidate.id, 'auto']],
    reviewerId: 'forged-reviewer', permissions: ['library:review'] };
  const submit = (cookie) => call(ctx.review, reviewPath, { method: 'POST', cookie, body: input });
  assert.equal((await submit()).status, 401);

  const ownerLogin = await ctx.start();
  const location = new URL(ownerLogin.headers.location);
  assert.equal(location.origin, issuer);
  assert.equal(location.searchParams.get('redirect_uri'), googleLocalOrigin + authPath + 'callback');
  assert.equal(location.searchParams.get('code_challenge_method'), 'S256');
  const ownerReply = await ctx.finish(ownerLogin, owner);
  assert.equal(ownerReply.headers.location, '/library-review.html');
  assert.match(ownerReply.headers['set-cookie'][1], /HttpOnly; Secure; SameSite=Lax/);
  const ownerSession = cookieValue(ownerReply.headers['set-cookie'][1]);
  assert.equal((await call(ctx.auth.handle, authPath + 'status', { cookie: ownerSession })).body.googleSubject, owner);
  assert.equal(ctx.exchanges[0].get('client_secret'), ctx.env.NONLA_GOOGLE_CLIENT_SECRET);
  const challenge = await crypto.subtle.digest('SHA-256', Buffer.from(ctx.exchanges[0].get('code_verifier')));
  assert.equal(Buffer.from(challenge).toString('base64url'), location.searchParams.get('code_challenge'));
  assert.equal((await submit(ownerSession)).status, 403);

  const otherReply = await ctx.finish(await ctx.start(), other);
  const otherSession = cookieValue(otherReply.headers['set-cookie'][1]);
  assert.equal(ctx.admin('grant', other).status, 1);
  assert.equal(ctx.admin('grant', owner).status, 0);
  assert.equal((await submit(otherSession)).status, 403);
  const approved = await submit(ownerSession);
  assert.equal(approved.status, 200);
  const [{ libraryId }] = approved.body.approved;

  assert.equal(ctx.admin('revoke', owner).status, 0);
  assert.equal((await submit(ownerSession)).status, 403);
  for (const path of ['/pin', '/locate']) {
    assert.equal((await call(ctx.review, reviewPath + path, { method: 'POST', cookie: ownerSession,
      body: { libraryId, lat: 21, lon: 105 } })).status, 403);
  }
  const audit = new DatabaseSync(ctx.env.NONLA_LIBRARY_DB, { readOnly: true });
  t.after(() => audit.close());
  assert.deepEqual(audit.prepare('SELECT reviewer_id FROM library_review_decisions').all().map((row) => row.reviewer_id),
    ['google:' + owner]);
  assert.equal((await call(ctx.auth.handle, authPath + 'logout', { method: 'POST', origin: 'http://other.test',
    cookie: ownerSession })).status, 403);
  const logout = await call(ctx.auth.handle, authPath + 'logout', { method: 'POST', cookie: ownerSession });
  assert.equal(logout.status, 303);
  assert.equal((await submit(ownerSession)).status, 401);
});

test('2.5 · Google callback consumes state once and rejects mismatched state, wrong claims, bad signatures and expiry', async (t) => {
  const ctx = await setup(t);
  assert.equal(createGoogleReviewerAuth({ NONLA_GOOGLE_CLIENT_ID: 'one-setting' }), null);
  assert.equal(createGoogleReviewerAuth({ ...ctx.env, HOST: '0.0.0.0' }), null);
  assert.equal((await call(ctx.auth.handle, authPath + 'status', { host: '127.0.0.1:3000' })).status, 404);
  assert.equal((await call(ctx.auth.handle, authPath + 'login', { method: 'POST', origin: 'http://other.test' })).status, 403);

  const login = await ctx.start();
  const wrong = await call(ctx.auth.handle, authPath + 'callback?code=fake-code&state=wrong',
    { cookie: cookieValue(login.headers['set-cookie'][0]) });
  assert.equal(wrong.headers.location, '/library-review.html?google=error');
  assert.equal(ctx.exchanges.length, 0);
  const success = await ctx.finish(login, owner);
  assert.equal(success.headers.location, '/library-review.html');
  const replay = await ctx.finish(login, owner);
  assert.equal(replay.headers.location, '/library-review.html?google=error');
  assert.equal(ctx.exchanges.length, 1);

  const { privateKey: foreignKey } = await generateKeyPair('RS256');
  for (const [claims, key] of [[{ nonce: 'wrong' }], [{ aud: 'wrong' }],
    [{ iss: 'https://other.test' }], [{ exp: 1 }], [{}, foreignKey]]) {
    const rejected = await ctx.finish(await ctx.start(), owner, claims, key);
    assert.equal(rejected.headers.location, '/library-review.html?google=error');
    assert.equal(rejected.headers['set-cookie'].length, 1, 'no session cookie on rejection');
  }
  const expiredLogin = await ctx.start();
  ctx.step(601_000);
  assert.equal((await ctx.finish(expiredLogin, owner)).headers.location, '/library-review.html?google=error');
  ctx.step(8 * 3600 * 1000);
  const expired = await call(ctx.auth.handle, authPath + 'status',
    { cookie: cookieValue(success.headers['set-cookie'][1]) });
  assert.deepEqual(expired.body, { enabled: true });
});

test('2.5 · bootstrap can identify Thịnh on localhost while owner configuration is still absent', async (t) => {
  const ctx = await setup(t, '');
  const signedIn = await ctx.finish(await ctx.start(), owner);
  const cookie = cookieValue(signedIn.headers['set-cookie'][1]);
  assert.equal((await call(ctx.auth.handle, authPath + 'status', { cookie })).body.googleSubject, owner);
  assert.equal((await call(ctx.review, reviewPath, { method: 'POST', cookie, body: {} })).status, 403);
  assert.equal(ctx.admin('grant', owner).status, 1);
});

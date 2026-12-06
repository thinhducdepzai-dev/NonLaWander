import { createHash, randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { createRemoteJWKSet, jwtVerify } from 'jose';

export const googleLocalOrigin = 'http://localhost:3000';
const googleIssuer = 'https://accounts.google.com';
const authPath = '/auth/google/';
const callbackUrl = googleLocalOrigin + authPath + 'callback';
const tokenUrl = 'https://oauth2.googleapis.com/token';
const stateCookie = '__Host-nonla-google-state';
const sessionCookie = '__Host-nonla-review';
const stateSeconds = 600;
const sessionSeconds = 8 * 3600;
const randomToken = () => randomBytes(32).toString('base64url');
const digest = (token) => createHash('sha256').update(token).digest('base64url');
const validSubject = (value) => typeof value === 'string' && /^[\x21-\x7e]{1,255}$/.test(value);

export function openGoogleReviewerStore(path) {
  if (!path?.trim() || path.trim() === ':memory:') throw new Error('Cần tệp SQLite bền vững qua NONLA_LIBRARY_DB.');
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS google_review_accounts (subject TEXT PRIMARY KEY NOT NULL);
    CREATE TABLE IF NOT EXISTS google_review_grants (
      subject TEXT PRIMARY KEY NOT NULL REFERENCES google_review_accounts(subject)
    );
    CREATE TABLE IF NOT EXISTS google_review_sessions (
      token_hash TEXT PRIMARY KEY NOT NULL, subject TEXT NOT NULL REFERENCES google_review_accounts(subject), expires INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS google_review_challenges (
      state_hash TEXT PRIMARY KEY NOT NULL, nonce TEXT NOT NULL, verifier TEXT NOT NULL, expires INTEGER NOT NULL
    );`);
  const saveChallenge = db.prepare('INSERT INTO google_review_challenges VALUES (?, ?, ?, ?)');
  const takeChallenge = db.prepare(`DELETE FROM google_review_challenges WHERE state_hash = ? AND expires > ?
    RETURNING nonce, verifier`);
  const saveAccount = db.prepare('INSERT OR IGNORE INTO google_review_accounts VALUES (?)');
  const saveSession = db.prepare('INSERT INTO google_review_sessions VALUES (?, ?, ?)');
  const readSession = db.prepare(`SELECT s.subject, EXISTS (
    SELECT 1 FROM google_review_grants g WHERE g.subject = s.subject
  ) AS granted FROM google_review_sessions s WHERE s.token_hash = ? AND s.expires > ?`);
  const deleteSession = db.prepare('DELETE FROM google_review_sessions WHERE token_hash = ?');
  const purgeChallenges = db.prepare('DELETE FROM google_review_challenges WHERE expires <= ?');
  const purgeSessions = db.prepare('DELETE FROM google_review_sessions WHERE expires <= ?');
  const known = db.prepare('SELECT 1 FROM google_review_accounts WHERE subject = ?');
  const grant = db.prepare('INSERT OR IGNORE INTO google_review_grants VALUES (?)');
  const revoke = db.prepare('DELETE FROM google_review_grants WHERE subject = ?');
  return {
    close: () => db.close(),
    start(now) {
      purgeChallenges.run(now);
      const state = randomToken(), nonce = randomToken(), verifier = randomToken();
      saveChallenge.run(digest(state), nonce, verifier, now + stateSeconds);
      return { state, nonce, verifier };
    },
    consume: (state, now) => takeChallenge.get(digest(state), now),
    signIn(subject, now) {
      purgeSessions.run(now);
      saveAccount.run(subject);
      const token = randomToken();
      saveSession.run(digest(token), subject, now + sessionSeconds);
      return token;
    },
    session: (token, now) => readSession.get(digest(token), now),
    signOut: (token) => deleteSession.run(digest(token)),
    setOwnerReviewPermission(owner, subject, enabled) {
      if (!validSubject(owner) || owner !== subject) throw new Error('Chỉ ID Thịnh đã cấu hình mới được cấp hoặc thu hồi quyền duyệt.');
      if (!known.get(subject)) throw new Error('ID này cần đăng nhập Google thành công trước.');
      (enabled ? grant : revoke).run(subject);
    },
  };
}

function readCookie(request, name) {
  const values = (request.headers.cookie ?? '').split(';').map((part) => part.trim())
    .filter((part) => part.startsWith(name + '='));
  const value = values.length === 1 ? values[0].slice(name.length + 1) : '';
  return /^[a-zA-Z0-9_-]{43}$/.test(value) ? value : null;
}

const cookie = (name, value, age) => `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;
const localHosts = ['localhost', '127.0.0.1', '::1', '[::1]'];
const isLocal = (request) => request.headers.host === 'localhost:3000' &&
  /^(?:127\.0\.0\.1|::1|::ffff:127\.0\.0\.1)$/.test(request.socket.remoteAddress ?? '');

export function createGoogleReviewerAuth(env, {
  fetcher = fetch,
  keys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'), { timeoutDuration: 5000 }),
  now = Date.now,
} = {}) {
  const clientId = env.NONLA_GOOGLE_CLIENT_ID?.trim();
  const clientSecret = env.NONLA_GOOGLE_CLIENT_SECRET?.trim();
  const owner = env.NONLA_GOOGLE_OWNER_SUB?.trim();
  const path = env.NONLA_LIBRARY_DB;
  if (!clientId || !clientSecret || !path?.trim() || path.trim() === ':memory:' ||
      Number(env.PORT || 3000) !== 3000 || !localHosts.includes(env.HOST || '127.0.0.1')) return null;

  const store = openGoogleReviewerStore(path);
  const seconds = () => Math.floor(now() / 1000);
  const session = (request) => {
    const token = isLocal(request) && readCookie(request, sessionCookie);
    return token ? store.session(token, seconds()) : undefined;
  };

  function authenticate(request) {
    const current = session(request);
    if (!current) return null;
    return {
      id: `google:${current.subject}`,
      permissions: current.subject === owner && current.granted ? ['library:review'] : [],
    };
  }

  async function callback(request, response) {
    const params = new URL(request.url, googleLocalOrigin).searchParams;
    const state = readCookie(request, stateCookie);
    if (!state || params.getAll('state').length !== 1 || params.get('state') !== state) {
      return redirect(response, '/library-review.html?google=error');
    }
    const saved = store.consume(state, seconds());
    const cookies = [cookie(stateCookie, '', 0)];
    try {
      const code = params.get('code');
      if (!saved || params.has('error') || !code || params.getAll('code').length !== 1) throw new Error();
      const result = await fetcher(tokenUrl, {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8000),
        body: new URLSearchParams({ code, client_id: clientId, client_secret: clientSecret,
          redirect_uri: callbackUrl, grant_type: 'authorization_code', code_verifier: saved.verifier }),
      });
      if (!result.ok) throw new Error();
      const { id_token: idToken } = await result.json();
      const { payload } = await jwtVerify(idToken, keys, {
        algorithms: ['RS256'], issuer: [googleIssuer, 'accounts.google.com'], audience: clientId,
        requiredClaims: ['iat', 'exp', 'sub', 'nonce'], currentDate: new Date(now()),
      });
      if (!validSubject(payload.sub) || payload.nonce !== saved.nonce || payload.aud !== clientId ||
          (payload.azp !== undefined && payload.azp !== clientId) || payload.iat > seconds() + 60) throw new Error();

      const previous = readCookie(request, sessionCookie);
      const token = store.signIn(payload.sub, seconds());
      if (previous) store.signOut(previous);
      cookies.push(cookie(sessionCookie, token, sessionSeconds));
      return redirect(response, '/library-review.html', cookies);
    } catch {
      return redirect(response, '/library-review.html?google=error', cookies);
    }
  }

  function redirect(response, location, cookies = []) {
    response.writeHead(303, { Location: location, 'Set-Cookie': cookies }).end();
  }

  async function handle(request, response, path) {
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('Referrer-Policy', 'no-referrer');
    if (!isLocal(request)) return response.writeHead(404).end();
    if (path === authPath + 'status' && request.method === 'GET') {
      const current = session(request);
      return response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
        .end(JSON.stringify({ enabled: true, googleSubject: current?.subject }));
    }
    if (path === authPath + 'callback' && request.method === 'GET') return callback(request, response);
    if (![authPath + 'login', authPath + 'logout'].includes(path)) return response.writeHead(404).end();
    if (request.method !== 'POST') return response.writeHead(405, { Allow: 'POST' }).end();
    if (request.headers.origin !== googleLocalOrigin) return response.writeHead(403).end();
    if (path === authPath + 'logout') {
      const token = readCookie(request, sessionCookie);
      if (token) store.signOut(token);
      return redirect(response, '/library-review.html', [cookie(sessionCookie, '', 0)]);
    }

    const { state, nonce, verifier } = store.start(seconds());
    const params = new URLSearchParams({ client_id: clientId, redirect_uri: callbackUrl,
      response_type: 'code', scope: 'openid', state, nonce, code_challenge: digest(verifier), code_challenge_method: 'S256',
      prompt: 'select_account' });
    return redirect(response, `${googleIssuer}/o/oauth2/v2/auth?${params}`, [cookie(stateCookie, state, stateSeconds)]);
  }

  return { authenticate, handle, close: store.close };
}

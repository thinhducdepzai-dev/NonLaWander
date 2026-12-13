import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { createAgentPilotServer } from '../scripts/agent-pilot-27e-server.mjs';
import { maxCallCost } from '../wander-ai.mjs';
import { createAiClient } from '../public/ai-options.js';

const input = {
  task: 'chat',
  request: 'Thử xếp Cà phê Đinh',
  context: { start: 480, end: 1380, people: 1, budget: null, knownCost: 0 },
  candidates: [{ id: 'dinh-cafe', name: 'Cà phê Đinh', duration: 55, price: 55_000, evidence: [] }],
};

function successfulResponse(input_tokens, output_tokens) {
  return Response.json({
    status: 'completed',
    output: [{ content: [{ type: 'output_text', text: JSON.stringify({
      options: [{ ids: ['dinh-cafe'], facts: [] }],
    }) }] }],
    usage: { input_tokens, output_tokens },
  });
}

function temporaryDirectory(t) {
  const directory = mkdtempSync(join(tmpdir(), 'nonla-pilot-27e-test-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  return directory;
}

async function startPilot(directory, fetcher) {
  const { server, ledgerPath } = createAgentPilotServer(directory, { fetcher });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = `http://127.0.0.1:${server.address().port}`;
  return {
    ledgerPath,
    close: () => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())),
    async usage() {
      const response = await fetch(origin + '/api/wander-ai/usage');
      assert.equal(response.status, 200);
      return response.json();
    },
    async send(fields = {}) {
      const response = await fetch(origin + '/api/wander-ai/options', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Sec-Fetch-Site': 'same-origin', Origin: origin },
        body: JSON.stringify({ ...input, ...fields }),
      });
      return { status: response.status, body: await response.json() };
    },
  };
}

function sqliteAttempts(path) {
  const db = new DatabaseSync(path, { readOnly: true });
  try {
    return db.prepare('SELECT state, amount FROM wander_ai_attempts ORDER BY id').all();
  } finally {
    db.close();
  }
}

test('2.7e pilot blocks the thirteenth dispatch before retry even with budget left, and survives restart', async (t) => {
  const directory = temporaryDirectory(t);
  let calls = 0;
  const pilot = await startPilot(directory, async () => {
    calls++;
    return calls === 12 ? new Response(null, { status: 503 }) : successfulResponse(1, 1);
  });
  try {
    assert.equal(pilot.ledgerPath, join(directory, 'pilot-ai.sqlite'));
    assert.deepEqual(await pilot.usage(), { limit: 3_640_000, maxAttempts: 12, usage: [] });
    for (let turn = 0; turn < 11; turn++) {
      const fields = turn % 2 ? { task: 'planning' } : {
        agent: { tripId: 'pilot-trip', requestId: `pilot-request-${turn}`, turnId: `turn-${turn}`, level: 'simple' },
      };
      assert.equal((await pilot.send(fields)).status, 200);
    }
    const blocked = await pilot.send({ task: 'planning' });
    assert.deepEqual(blocked, { status: 429, body: { code: 'attempt-limit' } });
    assert.equal(calls, 12);
    const attempts = sqliteAttempts(pilot.ledgerPath);
    assert.deepEqual(attempts.map(({ state }) => state), [...Array(11).fill('settled'), 'unknown']);
    assert.ok(attempts.reduce((total, { amount }) => total + amount, maxCallCost) < 3_640_000);
  } finally {
    await pilot.close();
  }

  const reopened = await startPilot(directory, async () => { calls++; return successfulResponse(1, 1); });
  try {
    assert.deepEqual(await reopened.send(), { status: 429, body: { code: 'attempt-limit' } });
    assert.equal(calls, 12);
    assert.equal(sqliteAttempts(reopened.ledgerPath).length, 12);
  } finally {
    await reopened.close();
  }
});

test('2.7e pilot budget blocks concurrent dispatch and retry while attempts remain', async (t) => {
  const directory = temporaryDirectory(t);
  const held = Promise.withResolvers();
  const release = Promise.withResolvers();
  let calls = 0;
  const pilot = await startPilot(directory, async () => {
    calls++;
    if (calls === 1) return successfulResponse(400_000, 900);
    if (calls < 6) return new Response(null, { status: 400 });
    held.resolve();
    await release.promise;
    return new Response(null, { status: 503 });
  });
  try {
    assert.equal((await pilot.send()).status, 200);
    for (let attempt = 0; attempt < 4; attempt++) assert.equal((await pilot.send()).status, 502);
    const pending = pilot.send();
    // Also fail promptly if the sixth request is rejected before reaching the fixture.
    await Promise.race([held.promise, pending]);
    assert.equal(calls, 6);
    const usage = await pilot.usage();
    assert.equal(usage.maxAttempts, 12);
    const [row] = usage.usage;
    assert.equal(row.attempts, 6);
    assert.equal(row.spent, maxCallCost);
    assert.equal(row.reserved, maxCallCost);
    assert.equal(row.unknown, 4 * maxCallCost);
    assert.deepEqual(sqliteAttempts(pilot.ledgerPath).map(({ state }) => state),
      ['settled', 'unknown', 'unknown', 'unknown', 'unknown', 'reserved']);

    assert.deepEqual(await pilot.send({ task: 'planning' }), { status: 429, body: { code: 'budget' } });
    assert.equal(calls, 6);
    release.resolve();
    assert.deepEqual(await pending, { status: 429, body: { code: 'budget' } });
    assert.equal(calls, 6);
    const [settled] = (await pilot.usage()).usage;
    assert.equal(settled.reserved, 0);
    assert.equal(settled.unknown, 5 * maxCallCost);
    assert.equal(settled.spent + settled.unknown, 3_636_450);
  } finally {
    release.resolve();
    await pilot.close();
  }
});

test('2.7e dinner returns a classified fallback for one grouped option and accepts two distinct branches', async (t) => {
  const directory = temporaryDirectory(t);
  const branches = [
    { id: 'discovery-pilot-lau', name: 'Bếp thử', duration: 45, price: 200_000, evidence: ['lẩu'],
      topicEvidence: [{ kind: 'topic', label: 'lẩu', basis: 'offer', sourceUrl: 'https://example.invalid/pilot-lau' }] },
    { id: 'discovery-pilot-nuong', name: 'Bếp thử', duration: 45, price: 210_000, evidence: ['nướng'],
      topicEvidence: [{ kind: 'topic', label: 'nướng', basis: 'offer', sourceUrl: 'https://example.invalid/pilot-nuong' }] },
  ];
  const ids = branches.map(({ id }) => id);
  let count = 0;
  const pilot = await startPilot(directory, async (_url, { body }) => {
    const { text } = JSON.parse(body);
    const schema = text.format.schema.properties.options;
    assert.equal(schema.minItems, 2);
    assert.equal(schema.maxItems, 2);
    assert.deepEqual(schema.items.properties.ids.items.enum, ids);
    const groups = ++count === 1 ? [ids] : ids.map((id) => [id]);
    return Response.json({
      status: 'completed',
      output: [{ content: [{ type: 'output_text', text: JSON.stringify({
        options: groups.map((group) => ({ ids: group, facts: [] })),
      }) }] }],
      usage: { input_tokens: 400, output_tokens: 100 },
    });
  });
  try {
    const fields = { request: 'Từ 19h ăn lẩu hoặc nướng', candidates: branches };
    const rejected = await pilot.send(fields);
    assert.deepEqual(rejected, { status: 502, body: { code: 'provider', reason: 'options-count' } });
    assert.equal(count, 1);
    const browser = createAiClient(async () => Response.json(rejected.body, { status: rejected.status }));
    assert.match((await browser.options(fields)).notice, /Đang dùng luật cục bộ/);

    const accepted = await pilot.send(fields);
    assert.equal(accepted.status, 200);
    assert.deepEqual(accepted.body.options.map(({ ids: group, citations }) => [group[0], citations[0].sourceUrl]),
      branches.map(({ id, topicEvidence }) => [id, topicEvidence[0].sourceUrl]));
    assert.equal(count, 2);
    assert.deepEqual(sqliteAttempts(pilot.ledgerPath).map(({ state, amount }) => [state, amount]),
      [['settled', 750], ['settled', 750]]);
  } finally {
    await pilot.close();
  }
});

test('2.10a.1 validates chat effort before dispatch and accounts for the same effort across retries', async (t) => {
  const directory = temporaryDirectory(t);
  const bodies = [];
  const pilot = await startPilot(directory, async (url, { body }) => {
    assert.equal(url, 'https://api.openai.com/v1/responses');
    const request = JSON.parse(body);
    const effort = request.reasoning?.effort;
    bodies.push(request);
    assert.deepEqual({ ...sqliteAttempts(pilot.ledgerPath).at(-1) }, { state: 'reserved', amount: 606_075 });
    if (effort && bodies.length % 2 === 1) return new Response(null, { status: 503 });
    if (effort === 'high') {
      return Response.json({
        status: 'incomplete', incomplete_details: { reason: 'max_output_tokens' },
        usage: { input_tokens: 400, output_tokens: 900, output_tokens_details: { reasoning_tokens: 900 } },
      });
    }
    return successfulResponse(400, 100);
  });
  try {
    for (const reasoningEffort of ['low', 'medium', 'high']) {
      const agent = { tripId: 'pilot-trip', requestId: `request-${reasoningEffort}`, turnId: 'first-turn', level: 'simple' };
      const fields = { reasoningEffort, agent };
      const result = await pilot.send(fields);
      assert.equal(result.status, reasoningEffort === 'high' ? 502 : 200);
      assert.deepEqual(result.body.usage, { attempts: 2, spent: reasoningEffort === 'high' ? 4_350 : 750,
        reserved: 0, unknown: maxCallCost });
      assert.deepEqual(bodies.slice(-2).map(({ reasoning }) => reasoning), [{ effort: reasoningEffort }, { effort: reasoningEffort }]);
      if (reasoningEffort === 'high') {
        assert.equal(result.body.reason, 'output-token-limit');
        assert.equal(result.body.options, undefined);
        const browser = createAiClient(async () => Response.json(result.body, { status: result.status }));
        assert.match((await browser.options(fields)).notice, /hết token đầu ra.*luật cục bộ/);
      }
      const blocked = await pilot.send(fields);
      assert.equal(blocked.status, 429);
      assert.equal(blocked.body.code, 'agent-turn');
    }
    assert.equal((await pilot.send()).status, 200);
    assert.equal(Object.hasOwn(bodies.at(-1), 'reasoning'), false);
    for (const fields of [{ reasoningEffort: 'extreme' }, { reasoningEffort: 'xhigh' },
      { reasoningEffort: null }, { task: 'planning', reasoningEffort: 'high' }]) {
      assert.deepEqual(await pilot.send(fields), { status: 400, body: { code: 'input' } });
    }
    assert.equal(bodies.length, 7);
    assert.ok(bodies.every(({ model, max_output_tokens }) => model === 'gpt-5.4-mini-2026-03-17' && max_output_tokens === 900));
    assert.deepEqual(sqliteAttempts(pilot.ledgerPath).map(({ state, amount }) => [state, amount]), [
      ['unknown', 606_075], ['settled', 750], ['unknown', 606_075], ['settled', 750],
      ['unknown', 606_075], ['settled', 4_350], ['settled', 750],
    ]);
  } finally {
    await pilot.close();
  }
});

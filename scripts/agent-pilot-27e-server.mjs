import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { createLibraryReviewStore } from '../library-review-server.mjs';
import { createWanderServer } from '../server.mjs';
import { createWanderAi, createWanderLedger, maxCallCost } from '../wander-ai.mjs';

export function seedPilotLibrary(path) {
  if (existsSync(path)) return;
  const library = createLibraryReviewStore(path, { testData: true });
  const fixture = (id, name, address, url, evidence, extra = {}) => ({
    id, name, address, sources: [{ url, supports: ['name', 'address',
      ...('coordinates' in extra ? ['coordinates'] : []), ...('pricePerPersonVnd' in extra ? ['pricePerPersonVnd'] : [])] }],
    topicEvidence: evidence.map(([kind, label, quote]) => ({
      kind, label, basis: kind === 'vibe' ? 'description' : 'offer', sourceUrl: url, ...(quote && { quote }),
    })), ...extra,
  });
  const items = [
    fixture('pilot:dinh', 'Cà phê Đinh', '13 Đinh Tiên Hoàng, Hà Nội', 'https://example.invalid/pilot-dinh-menu',
      [['topic', 'cà phê trứng'], ['vibe', 'yên tĩnh để đọc sách', 'Chi nhánh có góc yên tĩnh để đọc sách.']]),
    fixture('pilot:lau', 'Bếp thử', '12 Hàng Bạc, Hà Nội', 'https://example.invalid/pilot-lau',
      [['topic', 'lẩu']], { pricePerPersonVnd: 200_000, coordinates: { lat: 21.032, lon: 105.852 } }),
    fixture('pilot:nuong', 'Bếp thử', '40 Hàng Bạc, Hà Nội', 'https://example.invalid/pilot-nuong',
      [['topic', 'nướng']], { pricePerPersonVnd: 210_000, coordinates: { lat: 21.033, lon: 105.852 } }),
    fixture('pilot:pickup', 'Điểm Đón Xa', '30 phố Thử, Hà Nội', 'https://example.invalid/pilot-pickup',
      [], { coordinates: { lat: 21.075, lon: 105.85244 } }),
  ];
  try {
    // Seed the isolated test store directly and keep the production intake guard in place.
    for (const candidate of items) {
      const target = candidate.id === 'pilot:dinh' ? 'dinh-cafe' : 'new';
      library.approve({ version: 1, candidates: [candidate] }, [[candidate.id, target]], 'pilot-fixture');
    }
  } finally {
    library.close();
  }
}

function fixtureFetch(_url, { body }) {
  const { candidates } = JSON.parse(JSON.parse(body).input);
  const options = candidates.slice(0, 3).map(({ id }) => ({ ids: [id], facts: [] }));
  return Response.json({
    status: 'completed',
    output: [{ content: [{ type: 'output_text', text: JSON.stringify({ options }) }] }],
    usage: { input_tokens: 400, output_tokens: 100 },
  });
}

export function createAgentPilotServer(directory, { fetcher = fixtureFetch, key = 'pilot-fixture' } = {}) {
  const libraryPath = join(directory, 'pilot-library.sqlite');
  seedPilotLibrary(libraryPath);
  const ledgerPath = join(directory, 'pilot-ai.sqlite');
  const ledger = createWanderLedger(ledgerPath, { limit: 3_640_000, maxAttempts: 12 });
  try {
    const ai = createWanderAi({ mode: 'openai', key, ledger, fetcher });
    const server = createWanderServer({ testData: true, ai, env: { NONLA_LIBRARY_DB: libraryPath } });
    return { server, ledgerPath };
  } catch (error) {
    ledger.close();
    throw error;
  }
}

async function liveFetch(url, request) {
  const start = performance.now();
  try {
    const response = await fetch(url, request);
    console.error(JSON.stringify({ status: response.status, latencyMs: Math.round(performance.now() - start),
      providerRequestId: response.headers.get('x-request-id') }));
    return response;
  } catch (error) {
    console.error(JSON.stringify({ error: error.name, cause: error.cause?.code, latencyMs: Math.round(performance.now() - start) }));
    throw error;
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const { values: { live, directory: requestedDirectory } } = parseArgs({
    options: { live: { type: 'boolean' }, directory: { type: 'string' } },
  });
  const key = live ? process.env.OPENAI_API_KEY?.trim() : undefined;
  if (live && !key) {
    console.error('OPENAI_API_KEY chưa được nạp vào tiến trình pilot.');
    process.exit(1);
  }
  const directory = requestedDirectory ? resolve(requestedDirectory) : mkdtempSync(join(tmpdir(), 'nonla-agent-pilot-27e-'));
  const { server, ledgerPath } = createAgentPilotServer(directory, live ? { fetcher: liveFetch, key } : {});
  server.listen(0, '127.0.0.1', () => {
    const { port } = server.address();
    console.log(JSON.stringify({
      origin: `http://127.0.0.1:${port}`, ledgerPath, provider: live ? 'openai' : 'fixture', maxCallCost,
    }));
  });
}

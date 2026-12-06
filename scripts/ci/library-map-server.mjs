import { createWanderServer } from '../../server.mjs';
import { authenticate } from './library-review-sessions.mjs';

const [database] = process.argv.slice(2);
if (!database) throw new Error('Usage: node scripts/ci/library-map-server.mjs <temporary SQLite path>');

createWanderServer({ testData: true, env: { NONLA_LIBRARY_DB: database }, authenticateLibraryReviewer: authenticate })
  .listen(4319, '127.0.0.1');

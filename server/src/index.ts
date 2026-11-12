import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { createRepository, seedDatabaseIfEmpty } from './db/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function main() {
  const store = createRepository();
  await store.init();
  await seedDatabaseIfEmpty(store);

  const uploadsDir = path.resolve(__dirname, '../../uploads');
  const app = createApp(store, uploadsDir);

  const server = app.listen(env.PORT, () => {
    console.log(`Kindred API + Web listening on http://localhost:${env.PORT}`);
  });

  const shutdown = async () => {
    server.close();
    await store.close();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('Failed to start Kindred server:', err);
  process.exit(1);
});

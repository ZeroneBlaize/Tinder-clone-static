import { env } from '../config/env.js';
import { MongoStore } from './mongoStore.js';
import { SqliteStore } from './sqliteStore.js';
import type { StoreRepository } from './types.js';

export function createRepository(sqliteOverridePath?: string): StoreRepository {
  if (!sqliteOverridePath && env.MONGODB_URI) {
    return new MongoStore(env.MONGODB_URI);
  }
  return new SqliteStore(sqliteOverridePath ?? env.SQLITE_PATH);
}

import { env } from '../config/env.js';
import { LocalStorageAdapter } from './local.js';
import type { StorageAdapter } from './adapter.js';

let cached: StorageAdapter | undefined;

export function getStorage(): StorageAdapter {
  if (cached) return cached;
  if (env.STORAGE_DRIVER === 'local') {
    cached = new LocalStorageAdapter(env.STORAGE_LOCAL_ROOT);
  } else {
    throw new Error(`storage driver ${env.STORAGE_DRIVER} not implemented`);
  }
  return cached;
}

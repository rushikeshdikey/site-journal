import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { env } from '../config/env.js';
import type { PutResult, StorageAdapter } from './adapter.js';

const CONTENT_TYPE_FILE = '.content-type';

export class LocalStorageAdapter implements StorageAdapter {
  private readonly root: string;

  constructor(root: string) {
    this.root = path.resolve(root);
  }

  private resolve(key: string): string {
    const cleaned = key.replace(/^\/+/, '');
    const abs = path.resolve(this.root, cleaned);
    if (!abs.startsWith(this.root)) throw new Error('invalid key path');
    return abs;
  }

  async put(key: string, buf: Buffer, contentType: string): Promise<PutResult> {
    const abs = this.resolve(key);
    if (!existsSync(path.dirname(abs))) await mkdir(path.dirname(abs), { recursive: true });
    await writeFile(abs, buf);
    await writeFile(abs + CONTENT_TYPE_FILE, contentType);
    return { key, url: `${env.PUBLIC_BASE_URL}/api/uploads/${encodeURIComponent(key)}` };
  }

  async get(key: string): Promise<{ buf: Buffer; contentType: string }> {
    const abs = this.resolve(key);
    const buf = await readFile(abs);
    let contentType = 'application/octet-stream';
    try {
      contentType = (await readFile(abs + CONTENT_TYPE_FILE, 'utf8')).trim();
    } catch {
      /* fall through */
    }
    return { buf, contentType };
  }

  async signedUrl(key: string, _ttlSec: number): Promise<string> {
    // Local dev: URL is behind API auth, no signature needed.
    return `${env.PUBLIC_BASE_URL}/api/uploads/${encodeURIComponent(key)}`;
  }
}

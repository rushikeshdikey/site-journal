export interface PutResult {
  key: string;
  url: string;
}

export interface StorageAdapter {
  put(key: string, buf: Buffer, contentType: string): Promise<PutResult>;
  get(key: string): Promise<{ buf: Buffer; contentType: string }>;
  signedUrl(key: string, ttlSec: number): Promise<string>;
}

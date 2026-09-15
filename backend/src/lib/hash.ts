import argon2 from 'argon2';
import { createHash, randomBytes } from 'node:crypto';

const ARGON_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 65536, // 64 MB
  timeCost: 3,
  parallelism: 4,
} as const;

export function hashPassword(pw: string): Promise<string> {
  return argon2.hash(pw, ARGON_OPTIONS);
}

export function verifyPassword(hash: string, pw: string): Promise<boolean> {
  return argon2.verify(hash, pw);
}

export function newRefreshToken(): { plain: string; hashed: string } {
  const plain = randomBytes(64).toString('base64url');
  const hashed = sha256(plain);
  return { plain, hashed };
}

export function sha256(input: string): string {
  return createHash('sha256').update(input).digest('hex');
}

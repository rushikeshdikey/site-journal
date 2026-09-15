import { execSync } from 'node:child_process';
import { config as dotenvConfig } from 'dotenv';

process.env.NODE_ENV = 'test';
dotenvConfig();

/**
 * Prepare a throwaway test DB and set DATABASE_URL for the process.
 * Uses `psql`/`createdb`/`dropdb` from PATH (Homebrew or Docker exposing them).
 * The test DB is named site_journal_test and is dropped/recreated on each run
 * so migrations always start from a clean slate.
 */
export function prepareTestDb(): { url: string; dbName: string } {
  const dbName = process.env.TEST_DB_NAME ?? 'site_journal_test';
  const template = process.env.DATABASE_URL;
  if (!template) throw new Error('DATABASE_URL must be set for tests');

  const url = replaceDbName(template, dbName);

  try {
    execSync(`dropdb --if-exists ${dbName}`, { stdio: 'ignore' });
  } catch {
    /* ignore */
  }
  execSync(`createdb ${dbName}`, { stdio: 'inherit' });

  process.env.DATABASE_URL = url;
  // Prisma requires DIRECT_URL for migrations (it's referenced in schema.prisma).
  // Point both at the same test DB.
  process.env.DIRECT_URL = url;
  execSync('pnpm exec prisma migrate deploy', {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: url, DIRECT_URL: url },
  });

  return { url, dbName };
}

export function dropTestDb(dbName: string): void {
  try {
    execSync(`dropdb --if-exists ${dbName}`, { stdio: 'ignore' });
  } catch {
    /* ignore */
  }
}

function replaceDbName(url: string, dbName: string): string {
  // e.g. postgresql://user@host:5432/site_journal_dev → …/site_journal_test
  return url.replace(/\/[^/?]+(\?|$)/, `/${dbName}$1`);
}

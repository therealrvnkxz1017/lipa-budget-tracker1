// Minimal .env loader for standalone Node scripts (Next.js loads these itself at
// runtime, but plain `node scripts/*.mjs` invocations do not).
import fs from 'node:fs';
import path from 'node:path';

export function loadEnv() {
  const root = process.cwd();
  for (const file of ['.env.local', '.env']) {
    const full = path.join(root, file);
    if (!fs.existsSync(full)) continue;
    const text = fs.readFileSync(full, 'utf8');
    for (const rawLine of text.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq === -1) continue;
      const key = line.slice(0, eq).trim();
      let value = line.slice(eq + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (process.env[key] === undefined) process.env[key] = value;
    }
  }
}

export function connectionOptions() {
  const raw = process.env.DATABASE_URL;
  if (!raw) {
    console.error('\n[lipa] DATABASE_URL is not set.');
    console.error('       Add it to .env.local (local) or to the Render environment (production).\n');
    process.exit(1);
  }
  let cleaned = raw;
  try {
    const url = new URL(raw);
    url.searchParams.delete('sslmode');
    url.searchParams.delete('channel_binding');
    cleaned = url.toString();
  } catch {
    /* keep raw */
  }
  const isLocal = /(^|@)(localhost|127\.0\.0\.1|\[::1\])(:|\/)/.test(raw);
  const sslDisabled = /sslmode=disable/.test(raw) || isLocal || process.env.PGSSL === 'disable';
  return {
    connectionString: cleaned,
    ssl: sslDisabled ? false : { rejectUnauthorized: false },
    connectionTimeoutMillis: 15000,
  };
}

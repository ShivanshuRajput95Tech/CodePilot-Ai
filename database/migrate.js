import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const dir = dirname(fileURLToPath(import.meta.url));
const files = readdirSync(dir).filter((name) => /^\d+_.*\.sql$/.test(name)).sort();

if (!process.env.DATABASE_URL) {
  console.log('DATABASE_URL is not set. Run each migration in order in the Supabase SQL Editor:');
  for (const file of files) console.log(`  - database/migrations/${file}`);
  process.exit(0);
}

for (const file of files) {
  const sql = readFileSync(join(dir, file), 'utf8');
  const result = spawnSync('psql', [process.env.DATABASE_URL, '-v', 'ON_ERROR_STOP=1'], {
    input: sql,
    encoding: 'utf8'
  });
  if (result.status !== 0) {
    console.error(`Migration ${file} failed:\n${result.stderr}`);
    process.exit(1);
  }
  console.log(`Applied ${file}`);
}

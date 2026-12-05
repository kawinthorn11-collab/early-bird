// npm run worker:deploy — deploys the Worker with NOTION_CLIENT_ID from .env (wrangler.toml keeps it empty so it stays out of git).
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
const id = readFileSync('.env', 'utf8').match(/^NOTION_CLIENT_ID=(.+)$/m)?.[1].trim();
if (!id) { console.error('NOTION_CLIENT_ID is missing from .env'); process.exit(1); }
execFileSync('npx', ['wrangler', 'deploy', '--var', `NOTION_CLIENT_ID:${id}`], { cwd: 'worker', stdio: 'inherit' });

// npm run tutor:online — puts Mr.Pete on the live site while this Mac is awake: starts the gateway, opens a cloudflared
// tunnel to it, and tells the Worker the tunnel's address. Ctrl+C takes Mr.Pete offline again.
import { spawn, execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync, appendFileSync } from 'node:fs';

const env = readFileSync('.env', 'utf8');
if (!/^TUTOR_TOKEN=.{32,}$/m.test(env)) appendFileSync('.env', `\nTUTOR_TOKEN=${randomBytes(32).toString('hex')}\n`);
const token = readFileSync('.env', 'utf8').match(/^TUTOR_TOKEN=(.+)$/m)[1].trim();

const secret = (name, value) => execFileSync('npx', ['wrangler', 'secret', 'put', name], { cwd: 'worker', input: value, stdio: ['pipe', 'ignore', 'inherit'] });
const kids = [];
let stopping = false;
const quit = (code = 0) => {
  if (stopping) return;
  stopping = true;
  for (const k of kids) k.kill();
  process.exit(code);
};
process.on('SIGINT', () => quit()); process.on('SIGTERM', () => quit());

kids.push(spawn(process.execPath, ['server/tutor-gateway.mjs'], { stdio: 'inherit' }));
const tunnel = spawn('cloudflared', ['tunnel', '--no-autoupdate', '--url', 'http://127.0.0.1:5191'], { stdio: ['ignore', 'ignore', 'pipe'] });
kids.push(tunnel);
tunnel.on('error', () => { console.error('cloudflared is not installed: brew install cloudflared'); quit(); });
for (const child of kids) child.once('exit', code => {
  if (stopping) return;
  console.error(child === tunnel ? 'The tutor tunnel stopped.' : 'The tutor gateway stopped.');
  quit(code || 1);
});
let told = false;
const timeout = setTimeout(() => { console.error('No tutor tunnel in 90 seconds.'); quit(1); }, 90000);
tunnel.stderr.on('data', (d) => {
  const url = String(d).match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/)?.[0];
  if (!url || told) return;
  told = true;
  clearTimeout(timeout);
  try {
    secret('TUTOR_TOKEN', token);
    secret('TUTOR_URL', url);
  } catch {
    console.error('Worker connection update failed.');
    quit(1);
  }
  console.log('Mr.Pete is online on the live site. Keep this window open; Ctrl+C to stop.');
});

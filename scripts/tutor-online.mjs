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
const quit = () => { for (const k of kids) k.kill(); process.exit(0); };
process.on('SIGINT', quit); process.on('SIGTERM', quit);

kids.push(spawn(process.execPath, ['server/tutor-gateway.mjs'], { stdio: 'inherit' }));
const tunnel = spawn('cloudflared', ['tunnel', '--no-autoupdate', '--url', 'http://127.0.0.1:5191'], { stdio: ['ignore', 'ignore', 'pipe'] });
kids.push(tunnel);
tunnel.on('error', () => { console.error('cloudflared is not installed: brew install cloudflared'); quit(); });
let told = false;
tunnel.stderr.on('data', (d) => {
  const url = String(d).match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/)?.[0];
  if (!url || told) return;
  told = true;
  secret('TUTOR_TOKEN', token);
  secret('TUTOR_URL', url);
  console.log('Mr.Pete is online on the live site. Keep this window open; Ctrl+C to stop.');
});

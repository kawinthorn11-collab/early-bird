// npm run tutor:online — puts Mr.Pete on the live site while this Mac is awake: starts the gateway, opens a cloudflared
// tunnel to it, and tells the Worker the tunnel's address. Ctrl+C takes Mr.Pete offline again.
import { spawn, execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { readFileSync, appendFileSync } from 'node:fs';

const env = readFileSync('.env', 'utf8');
if (!/^TUTOR_TOKEN=/m.test(env)) appendFileSync('.env', `\nTUTOR_TOKEN=${randomBytes(32).toString('hex')}\n`);
const token = readFileSync('.env', 'utf8').match(/^TUTOR_TOKEN=(.*)$/m)?.[1].trim() ?? '';

if (token.length < 32) throw new Error('TUTOR_TOKEN must contain at least 32 characters');
// A replacement gateway may be verified on a second loopback port while
// the old tunnel keeps serving traffic. No change to the default local port.
const port = Number(process.env.TUTOR_PORT || '5191');
if(!Number.isInteger(port)||port<1024||port>65535)throw new Error('Invalid TUTOR_PORT');
const local = 'http://127.0.0.1:'+port;
let state;
function status(value) {
  if (state === value) return;
  state = value;
  console.log(value);
}
async function ready(base) {
  try {
    const check = await fetch(base + '/health', {
      headers: { 'x-tutor-token': token }, signal: AbortSignal.timeout(4500), redirect: 'error',
    });
    const ok = check.ok && check.headers.get('content-type')?.includes('application/json') && (await check.json()).ok === true;
    if (!ok) status('Gateway health response ' + check.status);
    return ok;
  } catch (e) {
    const code = String(e.cause?.code || e.name);
    status('Gateway health pending: ' + (/^[A-Za-z_0-9]+$/.test(code) ? code : 'connection'));
    return false;
  }
}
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

kids.push(spawn(process.execPath, ['server/tutor-gateway.mjs'], { stdio: 'inherit', env: {...process.env, TUTOR_PORT: String(port), TUTOR_TOKEN: token} }));
const tunnel = spawn('cloudflared', ['tunnel', '--no-autoupdate', '--url', local], {
  stdio: ['ignore', 'ignore', 'pipe'],
  env: { ...process.env, TUNNEL_EDGE_IP_VERSION: process.env.TUNNEL_EDGE_IP_VERSION || '4' },
});
kids.push(tunnel);
tunnel.on('error', () => { console.error('cloudflared is not installed: brew install cloudflared'); quit(1); });
for (const child of kids) child.once('exit', code => {
  if (stopping) return;
  console.error(child === tunnel ? 'The tutor tunnel stopped.' : 'The tutor gateway stopped.');
  quit(code || 1);
});
let told = false;
const timeout = setTimeout(() => { console.error('No verified tutor tunnel in 150 seconds.'); quit(1); }, 150000);
tunnel.stderr.on('data', async (d) => {
  if (/Registered tunnel connection/i.test(String(d))) console.log('Tunnel connected.');
  if (/\bERR\b/i.test(String(d))) status('Cloudflare tunnel reported an error.');
  const url = String(d).match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/)?.[0];
  if (!url || told) return;
  console.log('Waiting for a verified public connection.');
  told = true;
  // DNS propagation and tunnel registration can lag the URL announcement.
  // Preserve the previous route if the new gateway cannot be reached.
  while (!stopping && !(await ready(local) && await ready(url))) await delay(1500);
  if (stopping) return;
  clearTimeout(timeout);
  console.log('Local and public gateway health checks passed.');
  try {
    secret('TUTOR_TOKEN', token);
    secret('TUTOR_URL', url);
  } catch {
    console.error('Worker connection update failed.');
    return quit(1);
  }
  console.log('Worker connected to the verified Mr.Pete gateway. Keep this window open; Ctrl+C to stop.');
});

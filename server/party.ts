import { spawn } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, type WebSocket } from 'ws';
import { FULL, PATH, REPLACED } from '../src/net/protocol.ts';
import { Room, type Member } from './room.ts';

// Hosts a party for everyone on the same Wi-Fi. Started by `npm run party`,
// which builds the newest version of the game first.

const PORT = Number(process.env.PORT) || 5180;
const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4' };

/** This computer's address on the Wi-Fi. */
function wifiAddress() {
  const all = Object.entries(networkInterfaces()).flatMap(([name, list]) => (list ?? []).filter((a) => a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')).map((a) => ({ name, ip: a.address })));
  const home = all.filter((a) => /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.ip));
  return (home.find((a) => /^en\d/.test(a.name)) ?? home.find((a) => !/^(bridge|utun|vmnet|docker)/.test(a.name)) ?? all[0])?.ip;
}

const ip = wifiAddress(), address = ip ? `http://${ip}:${PORT}` : '';
// Pages from an earlier run notice a different number and reload themselves
const version = String(Date.now());

// The whole game is held in memory, and nothing else on this computer is served.
const files = new Map<string, { body: Buffer; type: string }>();
for (const f of readdirSync(DIST, { recursive: true, withFileTypes: true })) if (f.isFile()) {
  const path = join(f.parentPath, f.name);
  files.set('/' + path.slice(DIST.length).replaceAll('\\', '/'), { body: readFileSync(path), type: TYPES[extname(path)] ?? 'application/octet-stream' });
}
const page = files.get('/index.html')!;
page.body = Buffer.from(page.body.toString().replace('<body>', `<body data-party="${version}">`));

const http = createServer((req, res) => {
  const path = (req.url ?? '/').split('?')[0], file = files.get(path === '/' ? '/index.html' : path);
  if (!file) { res.writeHead(404).end('Not found'); return; }
  res.writeHead(200, { 'Content-Type': file.type, 'Cache-Control': file === page ? 'no-store' : 'max-age=3600' }).end(file.body);
});

const room = new Room(address);
const sockets = new Map<Member, WebSocket>();
const alive = new WeakSet<WebSocket>();
const say = (text: string) => console.log(`  ${text}  (${room.members.filter((m) => m.here).length} here)`);

const wss = new WebSocketServer({
  server: http, path: PATH, maxPayload: 1024, perMessageDeflate: false,
  // Only pages served from here may connect
  verifyClient: ({ origin, req }: { origin: string; req: { headers: { host?: string } } }) => { try { return new URL(origin).host === req.headers.host; } catch { return false; } },
});
wss.on('connection', (ws, req) => {
  const q = new URL(req.url ?? '/', 'http://x').searchParams, token = (q.get('id') ?? '').slice(0, 40);
  if (!token) { ws.close(); return; }
  if (q.get('v') !== version) { ws.send('{"t":"reload"}'); ws.close(); return; }
  const local = /^(::1|127\.|::ffff:127\.)/.test(req.socket.remoteAddress ?? '');
  const before = room.members.find((m) => m.token === token), old = before && sockets.get(before);
  const member = room.join(token, local, (text) => { if (ws.readyState === ws.OPEN && ws.bufferedAmount < 65536) ws.send(text); });
  if (!member) { ws.close(FULL); return; }
  sockets.set(member, ws);
  old?.close(REPLACED);
  alive.add(ws);
  if (!before || !old) say(`${member.racer} joined`);
  ws.on('pong', () => alive.add(ws));
  ws.on('message', (data) => room.receive(member, String(data)));
  ws.on('error', () => ws.terminate());
  ws.on('close', () => {
    if (sockets.get(member) !== ws) return;
    sockets.delete(member);
    room.leave(member);
    say(`${member.racer} left`);
  });
});
setInterval(() => { for (const ws of wss.clients) { if (!alive.has(ws)) ws.terminate(); else { alive.delete(ws); ws.ping(); } } }, 4000);

// Timers are not exact, so count the time that has really passed
let last = performance.now(), owed = 0;
setInterval(() => {
  const now = performance.now();
  owed = Math.min(owed + now - last, 250); last = now;
  while (owed >= 1000 / 60) { owed -= 1000 / 60; room.tick(); }
}, 5);

wss.on('error', () => {});
http.on('error', (e: NodeJS.ErrnoException) => {
  console.error(e.code === 'EADDRINUSE' ? `\n  A party is already running. Open http://localhost:${PORT}\n  To start again, press Ctrl + C in its Terminal window first.\n` : e.message);
  process.exit(1);
});
http.listen(PORT, () => {
  console.log(`\n  MASS' COTTAGE PARTY\n\n  You:      http://localhost:${PORT}\n  Friends:  ${address || 'no Wi-Fi found, connect and start again'}\n\n  Friends must be on the same Wi-Fi. Press Ctrl + C to stop.\n`);
  if (process.platform === 'darwin' && !process.env.NO_OPEN) {
    spawn('open', [`http://localhost:${PORT}`], { stdio: 'ignore' }).on('error', () => {});
    // keeps the Mac from dozing off for as long as this runs
    spawn('caffeinate', ['-i', '-w', String(process.pid)], { stdio: 'ignore' }).on('error', () => {});
  }
});

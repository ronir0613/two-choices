// Serves the finished game from ./dist to this computer only, and opens it in its own window.
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, sep } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(new URL('.', import.meta.url)), 'dist'), port = 5210, url = `http://127.0.0.1:${port}/`;
const type = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.mp4': 'video/mp4' };
const edge = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles].map((p) => p && join(p, 'Microsoft/Edge/Application/msedge.exe')).find((p) => p && existsSync(p));
const open = () => { if (process.argv.includes('--no-window')) return; if (edge) spawn(edge, [`--app=${url}`, '--start-fullscreen'], { detached: true, stdio: 'ignore' }).unref(); else spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref(); };
if (!existsSync(join(root, 'index.html'))) { console.error('The game has not been built yet. Run: npm install, then npm run build'); process.exit(1); }
createServer((q, r) => {
  let f; try { f = normalize(join(root, decodeURIComponent(new URL(q.url, url).pathname))); } catch { r.writeHead(400).end(); return; }
  if (f === root || f === root + sep) f = join(root, 'index.html');
  if (!f.startsWith(root + sep) || !existsSync(f) || !statSync(f).isFile()) { r.writeHead(404).end(); return; }
  r.writeHead(200, { 'content-type': type[extname(f)] ?? 'application/octet-stream', 'content-length': statSync(f).size, 'cache-control': 'no-cache' }); createReadStream(f).pipe(r);
}).on('error', (e) => { if (e.code === 'EADDRINUSE') { open(); setTimeout(() => process.exit(0), 500); } else throw e; }).listen(port, '127.0.0.1', () => { console.log('Two Choices is running. Close this window when you have finished playing.'); open(); });

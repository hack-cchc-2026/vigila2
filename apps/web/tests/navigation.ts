import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

import { fileURLToPath } from 'node:url';

process.env.NO_COLOR ??= '1';
const root = process.env.WEB_ROOT ?? path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const edge = process.env.BROWSER_PATH ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const profile = await mkdtemp(path.join(os.tmpdir(), 'vigila-navigation-'));
const vite = process.env.VITE_BIN ?? path.join(root, 'node_modules/vite/bin/vite.js');
const server = spawn(process.execPath, [vite, 'preview', '--host', '127.0.0.1', '--port', '0'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
let serverOutput = '';
server.stdout.setEncoding('utf8'); server.stderr.setEncoding('utf8');
server.stdout.on('data', (chunk: string) => { serverOutput += chunk.replaceAll(/\u001b\[[0-9;]*m/g, ''); });
server.stderr.on('data', (chunk: string) => { serverOutput += chunk.replaceAll(/\u001b\[[0-9;]*m/g, ''); });
type Pending = { resolve: (value: unknown) => void; reject: (error: Error) => void };
type CdpMessage = { id?: number; result?: unknown; error?: { message: string } };
type Target = { type: string; webSocketDebuggerUrl: string };
type RouteState = { query: string; active: string; tabs: string[]; app: string; dashboard: string; mapSvg: boolean; map3dCanvas: boolean; unstyledButtons: number; controlFont: string };

let browser: ChildProcess | undefined;
let ws: WebSocket | undefined;
async function waitFor<T>(fn: () => T | Promise<T>, label: string, timeout = 30000): Promise<NonNullable<T>> {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    const value = await fn();
    if (value) return value as NonNullable<T>;
    if (server.exitCode !== null) throw new Error(`Vite exited: ${serverOutput}`);
    await delay(150);
  }
  throw new Error(`Timeout ${label}: ${serverOutput.slice(-3000)}`);
}
try {
  const url = await waitFor(() => serverOutput.match(/https?:\/\/127\.0\.0\.1:(\d+)\//)?.[0], 'Vite ready');
  await waitFor(async () => { try { return (await fetch(url)).ok; } catch { return false; } }, 'HTTP server');
  browser = spawn(edge, ['--headless', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--remote-debugging-port=0', `--user-data-dir=${profile}`, url], { stdio: ['ignore', 'ignore', 'pipe'] });
  let browserOutput = '';
  browser.stderr?.setEncoding('utf8'); browser.stderr?.on('data', (chunk: string) => { browserOutput += chunk; });
  const port = await waitFor(() => browserOutput.match(/DevTools listening on ws:\/\/[^:]+:(\d+)/)?.[1], 'Edge CDP endpoint');
  const targets = await waitFor(async () => { try { return (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()) as Target[]; } catch { return null; } }, 'Edge tab');
  const target = targets.find(item => item.type === 'page'); assert.ok(target, 'Edge page exists');
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  ws = socket;
  await Promise.race([new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; }), delay(10000).then(() => { throw new Error('Timeout opening CDP websocket'); })]);
  let nextId = 0;
  const pending = new Map<number, Pending>();
  socket.onmessage = event => {
    const message = JSON.parse(String(event.data)) as CdpMessage;
    if (message.id && pending.has(message.id)) {
      const p = pending.get(message.id)!; pending.delete(message.id);
      if (message.error) p.reject(new Error(message.error.message)); else p.resolve(message.result);
    }
  };
  const cdp = <T = unknown>(method: string, params: Record<string, unknown> = {}) => new Promise<T>((resolve, reject) => {
    const id = ++nextId;
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`CDP timeout: ${method}`)); }, 20000);
    pending.set(id, { resolve: value => { clearTimeout(timer); resolve(value as T); }, reject: error => { clearTimeout(timer); reject(error); } });
    socket.send(JSON.stringify({ id, method, params }));
  });
  await cdp('Page.enable'); await cdp('Runtime.enable');
  const evaluate = async <T = unknown>(expression: string) => (await cdp<{ result: { value: T } }>('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.value;
  const inspect = async (query: string) => {
    const destination = new URL(url); destination.search = query;
    await cdp('Page.navigate', { url: destination.href });
    await waitFor(async () => evaluate(`location.search === ${JSON.stringify(query)} && document.readyState !== 'loading' && !!document.querySelector('nav.views [role="tablist"]') && document.querySelectorAll('nav.views [role="tab"]').length === 3`), `render route ${query}`);
    await waitFor(async () => evaluate('!document.querySelector(".view-loading")'), `content route ${query}`);
    const result = await evaluate<RouteState>(`({ query: location.search, active: document.querySelector('nav.views [role="tab"].dui-tab-active')?.innerText.trim() || '', tabs: [...document.querySelectorAll('nav.views [role="tab"]')].map(el => el.innerText.trim()), app: document.querySelector('.app')?.innerText || '', dashboard: document.querySelector('.dash')?.innerText || '', mapSvg: !!document.querySelector('.app svg.site-map'), unstyledButtons: document.querySelectorAll('button:not(.dui-btn):not(.dui-tab)').length, controlFont: getComputedStyle(document.querySelector('nav.views [role="tab"]')).fontFamily, map3dCanvas: !!document.querySelector('.m3d canvas.canvas-3d') })`);
    result.app = result.app.replaceAll(/\s+/g, ' ').trim();
    assert.equal(result.unstyledButtons, 0, `every button uses dui-btn or dui-tab on ${query || '/'}`);
    assert.match(result.controlFont, /Raleway/, `controls inherit Raleway on ${query || '/'}: ${result.controlFont}`);
    return result;
  };
  const tabs = await inspect('');
  assert.equal(tabs.tabs.length, 3, `exactly three navigation tabs: ${JSON.stringify(tabs.tabs)}`);
  const worker = await evaluate<string>(`Promise.race([navigator.serviceWorker.ready.then(r => r.active?.scriptURL ?? ''), new Promise(r => setTimeout(() => r(''), 10000))])`);
  assert.match(worker, /\/sw\.js$/, `service worker registered and active: ${JSON.stringify(worker)}`);
  assert.match(tabs.tabs[0], /Mapa 2D/); assert.match(tabs.tabs[1], /Mapa 3D/); assert.match(tabs.tabs[2], /Dashboard/);
  for (const retired of ['building', 'architecture', 'modules']) {
    const result = await inspect(`?view=${retired}`);
    assert.equal(result.query, `?view=${retired}`);
    assert.match(result.active, /Mapa 2D/, `${retired} falls back to the active 2D tab`);
    assert.ok(result.app.includes('PLANTA PISO 3 Y FAENA') && result.app.includes('ACOPIO A · PLANCHAS YESO-CARTÓN'), `${retired} renders 2D site map content`);
    assert.ok(result.app.includes('130') && result.app.includes('30 reservadas') && result.app.includes('100 disponible') && result.app.includes('120 necesita piso 3'), `${retired} renders observed stock and demand details`);
    assert.ok(result.mapSvg, `${retired} renders the 2D map SVG`);
  }
  // retired modes (camera sender, document scanner) must not come back
  const sender = await inspect('?sender=acA');
  assert.match(sender.active, /Mapa 2D/, 'old ?sender URL falls back to the 2D map');
  const scanner = await inspect('?view=3d&scanner=1');
  assert.match(scanner.active, /Mapa 3D/);
  assert.equal(await evaluate<boolean>(`!!document.querySelector('.modal, dialog[open]') || /Escanear|Cámaras/.test(document.querySelector('.m3d-panel')?.innerText ?? '')`), false, 'no scanner or camera controls in the 3D view');
  const map = await inspect('?view=2d');
  assert.ok(map.app.includes('PLANTA PISO 3 Y FAENA') && map.app.includes('ACOPIO A · PLANCHAS YESO-CARTÓN'), '2D map content rendered');
  assert.ok(map.app.includes('130') && map.app.includes('30 reservadas') && map.app.includes('100 disponible') && map.app.includes('120 necesita piso 3'), '2D map renders observed stock and demand details');
  assert.ok(map.mapSvg, '2D map renders its SVG');
  const dashboard = await inspect('?view=dashboard');
  assert.match(dashboard.active, /Dashboard/);
  assert.ok(dashboard.dashboard.includes('¿Cómo vamos?') && dashboard.dashboard.includes('restricciones liberadas') && dashboard.dashboard.includes('Vigila2 · Obra'), `dashboard-specific content rendered: ${dashboard.dashboard.slice(0, 300)}`);
  const map3d = await inspect('?view=3d');
  assert.match(map3d.active, /Mapa 3D/);
  assert.ok(map3d.map3dCanvas, 'independent 3D map renders its canvas');
  console.log('Navegación browser OK: service worker activo, Raleway y daisyUI en controles, 3 pestañas, 3 rutas retiradas en mapa 2D, sin emisor ni escáner, mapa 2D/3D y dashboard renderizados.');
} finally {
  ws?.close();
  browser?.kill();
  server.kill();
  await delay(300);
  await rm(profile, { recursive: true, force: true });
}

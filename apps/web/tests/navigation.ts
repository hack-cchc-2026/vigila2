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
type RouteState = { query: string; active: string; links: string[]; views: string[]; app: string; dashboard: string; page: string; mapSvg: boolean; map3dCanvas: boolean; unstyledButtons: number; controlFont: string };
const NAV = 'nav.shell-nav a[data-view]';
const VIEWS = ['dashboard', '2d', '3d', 'cases', 'inventory', 'planning', 'operations', 'simulation'];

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
  // the page target can show up a moment after the endpoint
  const target = await waitFor(async () => { try { return ((await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()) as Target[]).find(item => item.type === 'page'); } catch { return null; } }, 'Edge tab');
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
  const viewport = (width: number, height: number, mobile = false) => cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
  await viewport(1440, 900); // desktop: the sidebar is always visible from 1024 px
  const evaluate = async <T = unknown>(expression: string) => (await cdp<{ result: { value: T } }>('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.value;
  const inspect = async (query: string) => {
    const destination = new URL(url); destination.search = query;
    await cdp('Page.navigate', { url: destination.href });
    await waitFor(async () => evaluate(`location.search === ${JSON.stringify(query)} && document.readyState !== 'loading' && document.querySelectorAll(${JSON.stringify(NAV)}).length === ${VIEWS.length}`), `render route ${query}`);
    await waitFor(async () => evaluate('!document.querySelector(".view-loading")'), `content route ${query}`);
    const result = await evaluate<RouteState>(`(() => { const links = [...document.querySelectorAll(${JSON.stringify(NAV)})]; return { query: location.search, active: document.querySelector('nav.shell-nav a[aria-current="page"]')?.innerText.trim() || '', links: links.map(el => el.innerText.trim()), views: links.map(el => el.dataset.view), app: document.querySelector('.app')?.innerText || '', dashboard: document.querySelector('.dash')?.innerText || '', page: document.querySelector('.shell-page')?.innerText || '', mapSvg: !!document.querySelector('.app svg.site-map'), unstyledButtons: document.querySelectorAll('button:not(.dui-btn):not(.dui-tab)').length, controlFont: getComputedStyle(links[0]).fontFamily, map3dCanvas: !!document.querySelector('.m3d canvas.canvas-3d') }; })()`);
    result.app = result.app.replaceAll(/\s+/g, ' ').trim();
    assert.equal(result.unstyledButtons, 0, `every button uses dui-btn or dui-tab on ${query || '/'}`);
    assert.match(result.controlFont, /Raleway/, `controls inherit Raleway on ${query || '/'}: ${result.controlFont}`);
    return result;
  };
  const home = await inspect('');
  assert.deepEqual(home.views, VIEWS, `sidebar lists every view once, in order: ${JSON.stringify(home.views)}`);
  assert.match(home.active, /Mapa 2D/, 'no ?view opens the 2D map');
  const worker = await evaluate<string>(`Promise.race([navigator.serviceWorker.ready.then(r => r.active?.scriptURL ?? ''), new Promise(r => setTimeout(() => r(''), 10000))])`);
  assert.match(worker, /\/sw\.js$/, `service worker registered and active: ${JSON.stringify(worker)}`);
  for (const [i, label] of ['Dashboard', 'Mapa 2D', 'Gemelo digital 3D', 'Gestión de casos', 'Inventario', 'Planificación', 'Centro de operaciones', 'Modo Dios'].entries()) assert.match(home.links[i], new RegExp(label));
  // the three MVP modules (PLANNING.md §2.1) carry their ID; retired M1/M4 do not appear
  assert.ok(home.links.some(l => /Gestión de casos\s*M5/.test(l)) && home.links.some(l => /Inventario\s*M2/.test(l)) && home.links.some(l => /Planificación\s*M3/.test(l)), `module IDs in sidebar: ${JSON.stringify(home.links)}`);
  assert.ok(!home.links.some(l => /M1|M4|Escáner|Cámaras/.test(l)), 'retired modules are not in the sidebar');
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
  assert.match(scanner.active, /Gemelo digital/);
  assert.equal(await evaluate<boolean>(`!!document.querySelector('.modal, dialog[open]') || /Escanear|Cámaras/.test(document.querySelector('.m3d-panel')?.innerText ?? '')`), false, 'no scanner or camera controls in the 3D view');
  const map = await inspect('?view=2d');
  assert.ok(map.app.includes('PLANTA PISO 3 Y FAENA') && map.app.includes('ACOPIO A · PLANCHAS YESO-CARTÓN'), '2D map content rendered');
  assert.ok(map.app.includes('130') && map.app.includes('30 reservadas') && map.app.includes('100 disponible') && map.app.includes('120 necesita piso 3'), '2D map renders observed stock and demand details');
  assert.ok(map.mapSvg, '2D map renders its SVG');
  const dashboard = await inspect('?view=dashboard');
  assert.match(dashboard.active, /Dashboard/);
  assert.ok(dashboard.dashboard.includes('¿Cómo vamos?') && dashboard.dashboard.includes('restricciones liberadas') && dashboard.dashboard.includes('Vigila2 · Obra'), `dashboard-specific content rendered: ${dashboard.dashboard.slice(0, 300)}`);
  const map3d = await inspect('?view=3d');
  assert.match(map3d.active, /Gemelo digital/);
  assert.ok(map3d.map3dCanvas, 'independent 3D map renders its canvas');
  const pages: [string, RegExp, RegExp][] = [
    ['cases', /Gestión de casos/, /M5 · Gestión de casos[\s\S]*Aprobaciones[\s\S]*Informe del día/i],
    ['inventory', /Inventario/, /M2 · Inventario[\s\S]*Saldo confirmado[\s\S]*Movimientos del acopio A/i],
    ['planning', /Planificación/, /M3 · Planificación[\s\S]*restricciones liberadas[\s\S]*Paros de la semana/i],
    ['operations', /Centro de operaciones/, /Centro de operaciones[\s\S]*Gestión de casos[\s\S]*Inventario[\s\S]*Planificación[\s\S]*Aún no hay actividad/i],
    ['simulation', /Modo Dios/, /Modo Dios[\s\S]*Reloj del escenario[\s\S]*Acontecimientos/i],
  ];
  for (const [view, active, content] of pages) {
    const page = await inspect(`?view=${view}`);
    assert.match(page.active, active, `${view} is the active sidebar item`);
    assert.match(page.page, content, `${view} renders its page: ${page.page.slice(0, 200)}`);
  }
  // sidebar click navigates in place, keeps other params and adds a history entry
  await inspect('?view=planning&zone=acA');
  await evaluate(`document.querySelector('nav.shell-nav a[data-view="inventory"]').click()`);
  await waitFor(async () => evaluate(`location.search === '?view=inventory&zone=acA' && /M2 · Inventario/i.test(document.querySelector('.shell-page h1')?.parentElement?.innerText ?? '')`), 'sidebar click to inventory');
  await evaluate('history.back()');
  await waitFor(async () => evaluate(`location.search === '?view=planning&zone=acA' && /M3 · Planificación/i.test(document.querySelector('.shell-page')?.innerText ?? '')`), 'back button returns to planning');
  const click = (selector: string) => evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  const clickText = (label: string) => evaluate(`[...document.querySelectorAll('.shell-content button')].find(b => b.textContent.includes(${JSON.stringify(label)})).click()`);
  const until = (expression: string, label: string) => waitFor(async () => evaluate<boolean>(expression), label);
  const pageHas = (text: string) => `(document.querySelector('.shell-page')?.innerText ?? '').includes(${JSON.stringify(text)})`;

  // reviewing an approval from the cases page keeps the previous step in history
  await inspect('?view=cases&step3d=9');
  assert.ok(await evaluate<boolean>(`!${pageHas('Nada pendiente de firma')} && ${pageHas('Pendiente de tu firma')}`), 'daily report lists the same pending signatures as the list');
  await clickText('Revisar en el gemelo');
  await until(`location.search === '?view=3d&step3d=2' && !!document.querySelector('.m3d-signature button')`, 'review opens the approval step in the twin');
  await evaluate('history.back()');
  await until(`location.search === '?view=cases&step3d=9' && ${pageHas('9/9')}`, 'back restores the step of the cases page');

  // the stock confirmation counts as pending, and Alt+Arrow does not move the story
  const count = await inspect('?view=cases&step3d=6');
  assert.match(count.page, /Confirmar la salida de Bodega/, 'stock confirmation is listed as pending');
  await inspect('?view=3d&step3d=2');
  await cdp('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowLeft', code: 'ArrowLeft', windowsVirtualKeyCode: 37, modifiers: 1 });
  assert.equal(await evaluate<string>('location.search'), '?view=3d&step3d=2');

  // invalid steps fall back to the first one
  for (const step of ['abc', '2.5', '99']) {
    const page = await inspect(`?view=planning&step3d=${step}`);
    assert.match(page.page, /Paso 1 · /, `step3d=${step} falls back to step 1`);
  }

  // the clock stops at human decisions; signatures are shared and reset together with the scenario
  await inspect('?view=simulation');
  await clickText('Avanzar el tiempo');
  await until(`location.search === '?view=simulation&step3d=2' && ${pageHas('Antes de avanzar')}`, 'clock stops at the first approval');
  assert.equal(await evaluate<boolean>(`[...document.querySelectorAll('.shell-page button')].some(b => b.textContent.includes('Avanzar el tiempo'))`), false, 'cannot skip a pending signature');
  await clickText('Revisar en el gemelo');
  await until(`!!document.querySelector('.m3d-signature button')`, 'approval panel');
  await click('.m3d-signature button');
  await click('nav.shell-nav a[data-view="cases"]');
  await until(pageHas('firmada'), 'signature shows in cases');
  await click('nav.shell-nav a[data-view="simulation"]');
  await until(`${pageHas('Reinicia')} && !${pageHas('Antes de avanzar')}`, 'signed step unblocks the clock');
  // opening the local warehouse simulation keeps the step and the signatures (no page reload)
  await evaluate('window.__noReload = true');
  await clickText('Abrir la simulación local de Bodega');
  await until(`location.search === '?view=3d&step3d=2&inventory=simulation' && window.__noReload === true`, 'simulation opens in place');
  await click('nav.shell-nav a[data-view="cases"]');
  await until(pageHas('firmada'), 'signature survives the simulation');
  await click('nav.shell-nav a[data-view="simulation"]');
  await clickText('Reiniciar escenario');
  await until(`location.search.startsWith('?view=simulation&step3d=1')`, 'reset goes to step 1');
  await click('nav.shell-nav a[data-view="cases"]');
  await click('nav.shell-nav a[data-view="simulation"]');
  await clickText('Avanzar el tiempo');
  await until(pageHas('Antes de avanzar'), 'reset also clears signatures');

  // the Obra A question and signature are answered from the cases page and shared with the 2D map
  const idle = await inspect('?view=cases');
  assert.match(idle.page, /Sin preguntas abiertas ni firmas pendientes/);
  await inspect('?view=2d&step=2');
  await click('nav.shell-nav a[data-view="cases"]');
  await until(pageHas('¿A dónde fue?'), 'open question shows in cases');
  assert.equal(await evaluate<boolean>(`[...document.querySelectorAll('.shell-page button')].some(b => b.textContent.trim() === 'Firmar')`), false, 'a question shows no signing buttons');
  await clickText('Piso 2');
  await until(pageHas('pedido de 40 planchas'), 'answering opens the signature');
  await until(pageHas('Respuesta registrada: Piso 2.'), 'the answer is announced');
  assert.equal(await evaluate<string>('document.activeElement.id'), 'cases-site', 'focus stays on the section after answering');
  await clickText('Firmar');
  await until(pageHas('Sin preguntas abiertas ni firmas pendientes'), 'signed');
  await click('nav.shell-nav a[data-view="2d"]');
  await until(`(document.querySelector('.app')?.innerText ?? '').includes('Pedido enviado a compras')`, 'the 2D map keeps the answer and the signature');

  // the menu counts what waits for a person and the dashboard leads to the signature
  const badge = (view: string) => `document.querySelector('nav.shell-nav a[data-view="${view}"] .dui-badge-warning')?.textContent ?? ''`;
  await inspect('?view=dashboard&step3d=2');
  assert.match(await evaluate<string>(badge('cases')), /^1 pendiente/);
  await clickText('Revisar en el gemelo');
  await until(`new URLSearchParams(location.search).get('view') === '3d' && !!document.querySelector('.m3d-signature button')`, 'the dashboard leads to the signature');
  await clickText('Aprobar');
  await until(`(${badge('cases')}) === ''`, 'signing clears the count');
  await inspect('?view=dashboard&step3d=5');
  assert.match(await evaluate<string>(badge('inventory')), /^1 pendiente/);
  // the daily report follows the selected step
  const report = `document.querySelector('.wa .dui-chat-bubble').textContent`;
  const before = await evaluate<string>(report);
  await evaluate(`(() => { const s = document.querySelector('.dash select'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, '1'); s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  await until(`${report} !== ${JSON.stringify(before)}`, 'WhatsApp report follows the step');

  // no overlaps or horizontal overflow next to the sidebar
  const overflow = `[...document.querySelectorAll('.shell-content, .shell-page, .dash, .dash-kpis, .hb, .app main, .stock-summary')].filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.className)`;
  for (const width of [1024, 1366, 1440]) {
    await viewport(width, 768);
    for (const view of VIEWS.filter((v) => v !== '3d')) {
      await inspect(`?view=${view}`);
      assert.deepEqual(await evaluate<string[]>(overflow), [], `${view} fits at ${width}px`);
    }
    await inspect('?view=3d');
    const covered = await evaluate<string[]>(`[...document.querySelectorAll('.m3d-steps button')].filter(b => { const r = b.getBoundingClientRect(), bar = b.parentElement.getBoundingClientRect(); const x = r.left + r.width / 2; if (x > bar.right) return false; return !b.parentElement.contains(document.elementFromPoint(x, r.top + r.height / 2)); }).map(b => b.textContent)`);
    assert.deepEqual(covered, [], `no 3D step button is covered at ${width}px`);
  }

  // the collapsed sidebar persists and keeps accessible names
  await viewport(1440, 900);
  await inspect('?view=inventory');
  await click('button[aria-label="Contraer menú"]');
  await inspect('?view=planning');
  assert.equal(await evaluate<string>(`document.querySelector('nav.shell-nav a[data-view="cases"]').getAttribute('aria-label')`), 'Gestión de casos', 'collapsed links keep their name');
  await click('button[aria-label="Expandir menú"]');

  // phone (360 px): sidebar hidden behind the menu button; focus moves in, page is inert, focus returns
  await viewport(360, 740, true);
  await inspect('?view=dashboard');
  assert.equal(await evaluate<string>(`getComputedStyle(document.querySelector('.dui-drawer-side')).visibility`), 'hidden', 'sidebar hidden on phones');
  const menu = 'button[aria-label="Abrir menú"]';
  await click(menu);
  await until(`document.activeElement?.dataset.view === 'dashboard' && document.querySelector('.shell-content').inert && document.querySelector(${JSON.stringify(menu)}).getAttribute('aria-expanded') === 'true'`, 'menu takes focus and the page is inert');
  for (const type of ['keyDown', 'keyUp']) await cdp('Input.dispatchKeyEvent', { type, key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await until(`!document.querySelector('#shell-drawer').checked && document.activeElement === document.querySelector(${JSON.stringify(menu)})`, 'Escape closes and returns focus');
  await click(menu);
  await click('nav.shell-nav a[data-view="cases"]');
  await until(`location.search === '?view=cases' && !document.querySelector('#shell-drawer').checked`, 'phone navigation closes the sidebar');
  const small = `[...document.querySelectorAll('.shell-content button, .shell-content select, nav.shell-nav a')].filter(el => el.offsetParent && el.getBoundingClientRect().height < 47.5).map(el => (el.textContent.trim() || el.getAttribute('aria-label')) + ' ' + Math.round(el.getBoundingClientRect().height))`;
  for (const view of VIEWS) {
    await inspect(`?view=${view}&step=2`);
    if (view !== '3d') assert.ok(await evaluate<boolean>('document.documentElement.scrollWidth <= 360'), `${view} does not scroll sideways on phones`);
    assert.deepEqual(await evaluate<string[]>(small), [], `${view}: every control is 48px or more on phones`);
  }
  for (const width of [360, 1000]) {
    await viewport(width, 740, width < 500);
    await inspect('?view=3d');
    const hidden = await evaluate<string[]>(`[...document.querySelectorAll('.m3d-steps button')].filter(b => { const r = b.getBoundingClientRect(); const x = r.left + r.width / 2; if (x > b.parentElement.getBoundingClientRect().right || x > innerWidth) return false; return !b.parentElement.contains(document.elementFromPoint(x, r.bottom - 4)); }).map(b => b.textContent)`);
    assert.deepEqual(hidden, [], `no 3D step button is covered at ${width}px`);
    await inspect('?view=3d&step3d=8');
    assert.equal(await evaluate<boolean>(`(() => { const row = document.querySelector('.m3d-steps').getBoundingClientRect(); const b = document.querySelectorAll('.m3d-steps button')[7].getBoundingClientRect(); return b.left >= row.left - 1 && b.right <= row.right + 1; })()`), true, `the current 3D step is in view at ${width}px`);
  }
  console.log('Navegación browser OK: service worker activo, Raleway y daisyUI en controles, sidebar con 8 vistas (M2/M3/M5), rutas retiradas en mapa 2D, sin emisor ni escáner, mapas, dashboard, módulos, operaciones y Modo Dios renderizados, clic y atrás en el historial, firmas y reinicio, sin desbordes a 360/1024/1366/1440 px foco del menú móvil, preguntas en Casos y controles de 48 px en celular.');
} finally {
  ws?.close();
  browser?.kill();
  server.kill();
  await delay(300);
  await rm(profile, { recursive: true, force: true });
}

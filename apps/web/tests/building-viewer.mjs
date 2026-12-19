import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm, mkdir, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const edge = process.env.BROWSER_PATH ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const base = process.env.VIEWER_URL ?? 'http://127.0.0.1:5196/';
const origin = new URL(base).origin;
const profile = await mkdtemp(path.join(os.tmpdir(), 'mirador-edge-'));
const screenshots = path.join(os.tmpdir(), 'mirador-verificacion');
await mkdir(screenshots, { recursive:true });
const child = spawn(edge, ['--headless', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1440,1000', '--remote-debugging-port=0', `--user-data-dir=${profile}`, base], { stdio: ['ignore', 'ignore', 'pipe'] });
let stderr = '';
child.stderr.setEncoding('utf8'); child.stderr.on('data', chunk => { stderr += chunk; });
async function waitFor(fn, label, timeout = 15000) { const end = Date.now() + timeout; while (Date.now() < end) { const value = await fn(); if (value) return value; await delay(150); } throw new Error(`Timeout ${label}: ${stderr.slice(-3000)}`); }
try {
  const port = await waitFor(() => stderr.match(/DevTools listening on ws:\/\/[^:]+:(\d+)/)?.[1], 'CDP endpoint');
  const targets = await waitFor(async () => { try { return await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); } catch { return null; } }, 'tab target');
  const target = targets.find(t => t.type === 'page'); assert.ok(target, 'Edge page target exists');
  const ws = new WebSocket(target.webSocketDebuggerUrl); await Promise.race([new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; }), delay(5000).then(() => { throw new Error('Timeout opening CDP websocket'); })]);
  let id = 0; const pending = new Map(); ws.onmessage = event => { const msg = JSON.parse(event.data); if (msg.id && pending.has(msg.id)) { const p = pending.get(msg.id); pending.delete(msg.id); msg.error ? p.reject(new Error(msg.error.message)) : p.resolve(msg.result); } };
  const cdp = (method, params = {}) => new Promise((resolve, reject) => { const n = ++id; const timer = setTimeout(() => { pending.delete(n); reject(new Error(`CDP command timed out: ${method}`)); }, 12000); pending.set(n, { resolve: value => { clearTimeout(timer); resolve(value); }, reject: error => { clearTimeout(timer); reject(error); } }); ws.send(JSON.stringify({ id:n, method, params })); });
  await cdp('Page.enable'); await cdp('Runtime.enable'); await cdp('Emulation.setDeviceMetricsOverride', { width:1440, height:1000, deviceScaleFactor:1, mobile:false });
  const evaluate = async expression => (await cdp('Runtime.evaluate', { expression, returnByValue:true, awaitPromise:true })).result.value;
  async function visit(query, selector = null) { const u = new URL(origin); u.search = query; await cdp('Page.navigate', { url:u.href }); const ready = selector ? `location.search===${JSON.stringify(query)} && !!document.querySelector(${JSON.stringify(selector)})` : `location.search===${JSON.stringify(query)} && !!document.querySelector('nav.vistas')`; await waitFor(async () => evaluate(ready), `render ${query}`); await delay(500); return evaluate(`({query:location.search,mirador:!!document.querySelector('.mirador-canvas'),dash:!!document.querySelector('[class*="Dashboard"]'),nucleos:!!document.querySelector('[class*="Nucleos"]'),canvas:!!document.querySelector('canvas'),title:document.querySelector('h1')?.innerText,nav:[...document.querySelectorAll('nav.vistas button')].map(x=>x.innerText),body:document.body.innerText.slice(0,500)})`); }
  const routes = [];
  for (const [q, selector] of [['', 'nav.vistas'],['?view=2d','nav.vistas'],['?view=3d','canvas'],['?view=dashboard','nav.vistas'],['?view=modules','nav.vistas'],['?view=building','.mirador-canvas'],['?step=1','nav.vistas'],['?step3d=1','canvas']]) routes.push(await visit(q, selector));
  assert.ok(routes[0].nav.length >= 5, `Default navigation: ${JSON.stringify(routes[0])}`);
  assert.ok(routes[1].nav.length >= 5, '2D route preserves all navigation');
  assert.ok(routes[2].canvas, `3D route: ${JSON.stringify(routes[2])}`);
  assert.ok(routes[3].body.length > 0, `Dashboard route: ${JSON.stringify(routes[3])}`);
  assert.ok(routes[4].body.length > 0, `Núcleos route: ${JSON.stringify(routes[4])}`);
  assert.ok(routes[5].mirador, `Mirador route: ${JSON.stringify(routes[5])}`);
  await visit('?view=building', '.mirador-canvas');
  await waitFor(async () => evaluate('location.search==="?view=building" && !!document.querySelector(".mirador-canvas canvas") && !!document.querySelector(".mirador-panel")'), 'Mirador loaded');
  const initial = await evaluate(`(() => {const c=document.querySelector('.mirador-canvas canvas'),r=c.getBoundingClientRect();return {title:document.querySelector('.mirador-header h1')?.innerText,size:[r.width,r.height],context:document.querySelector('.mirador input[type=checkbox]')?.checked,incident:document.querySelector('.ubicacion')?.innerText,scroll:document.documentElement.scrollWidth-innerWidth}})()`);
  assert.equal(initial.title, 'Mirador Los Aromos'); assert.ok(initial.size[0] > 500 && initial.size[1] > 300); assert.equal(initial.context, true); assert.match(initial.incident, /P1/); assert.equal(initial.scroll, 0);
  const image = await cdp('Page.captureScreenshot', { format:'png', captureBeyondViewport:false }); await writeFile(path.join(screenshots, 'mirador-desktop.png'), Buffer.from(image.data, 'base64'));
  const controls = await evaluate(`(async()=>{const q=s=>document.querySelector(s),settle=()=>new Promise(r=>setTimeout(r,100)),change=(el,v)=>{el.value=v;el.dispatchEvent(new Event('change',{bubbles:true}));};q('.mirador input[type=checkbox]').click();const contextOff=!q('.mirador input[type=checkbox]').checked;q('.mirador input[type=radio]:not(:checked)').click();await settle();const plan=!!q('.mirador input[type=date]');if(plan){q('.mirador input[type=date]').value='2027-12-15';q('.mirador input[type=date]').dispatchEvent(new Event('change',{bubbles:true}));}const selects=[...document.querySelectorAll('.mirador select')],sector=selects.at(-1);change(sector,sector.options[1].value);await settle();const incident=q('.ubicacion').innerText,cut=selects[0];change(cut,'horizontal');await settle();const horizontal=!!q('.mirador input[type=range]');change(cut,'vertical');await settle();const vertical=!!q('.mirador input[type=range]');[...document.querySelectorAll('.mirador button')].find(b=>b.innerText==='Desactivar corte').click();await settle();return{contextOff,plan,incident,horizontal,vertical,noCut:cut.value==='ninguno'&&!q('.mirador input[type=range]')};})()`);
  assert.ok(controls.contextOff && controls.plan && controls.horizontal && controls.vertical && controls.noCut, JSON.stringify(controls));
  await cdp('Emulation.setDeviceMetricsOverride', { width:390, height:844, deviceScaleFactor:1, mobile:true }); await delay(500);
  const mobile = await evaluate('({width:innerWidth,scroll:document.documentElement.scrollWidth-innerWidth,canvas:!!document.querySelector(".mirador-canvas canvas"),panel:!!document.querySelector(".mirador-panel")})');
  assert.equal(mobile.width, 390); assert.equal(mobile.scroll, 0); assert.ok(mobile.canvas && mobile.panel);
  console.log(JSON.stringify({routes, initial, controls, mobile, screenshots}));
  ws.close();
} finally { child.kill(); await delay(300); await rm(profile, { recursive:true, force:true }); }

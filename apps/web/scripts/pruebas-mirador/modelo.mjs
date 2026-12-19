import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const glb = new Uint8Array(await readFile(new URL('../../public/modelos/mirador-los-aromos/mirador-los-aromos.glb', import.meta.url)));
assert.equal(new TextDecoder().decode(glb.slice(0, 4)), 'glTF', 'binary glTF magic');
assert.equal(new DataView(glb.buffer, glb.byteOffset, glb.byteLength).getUint32(4, true), 2, 'glTF 2.0');
assert.equal(new DataView(glb.buffer, glb.byteOffset, glb.byteLength).getUint32(8, true), glb.byteLength, 'GLB declared length');
const etapas = JSON.parse(await readFile(new URL('../../public/modelos/mirador-los-aromos/etapas.json', import.meta.url), 'utf8'));
assert.match(etapas.fuente, /Carta_Gantt/);
assert.match(etapas.tipo, /planificado/);
assert.ok(etapas.tareas.length >= 90);
assert.ok(etapas.tareas.some(t => t.niveles.includes('P3')));
console.log(`Modelo/etapas válidos: ${glb.byteLength} bytes; ${etapas.tareas.length} tareas planificadas.`);

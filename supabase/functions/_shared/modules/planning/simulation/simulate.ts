// Simulación masiva del agente Restricciones.
//
//   npx -y deno@2 run --allow-read --allow-write supabase/functions/_shared/modules/planning/simulation/simulate.ts \
//     [--perfil masivo|realista] [--semanas 52] [--compromisos 3000] [--semilla 2027] [--escenario critico] [--salida <carpeta>]
//
// Escribe <salida>/simulacion.json y <salida>/resumen.md. Luego:
//   uv run --with openpyxl python3 supabase/functions/_shared/modules/planning/simulation/excel.py <salida>/simulacion.json <salida>/Vigila2_Site_A_Simulation.xlsx
import { type Config, type Escenario, ESCENARIOS, type Perfil, PERFILES } from "./parameters.ts";
import { exportar, resumenMd } from "./results.ts";
import { Simulador } from "./simulator.ts";

function args(): { cfg: Partial<Config>; salida: string } {
  const a = Deno.args;
  const val = (k: string) => {
    const i = a.indexOf(`--${k}`);
    return i >= 0 ? a[i + 1] : undefined;
  };
  const entero = (k: string) => (val(k) ? Number.parseInt(val(k)!, 10) : undefined);
  const escenario = val("escenario");
  if (escenario && !(escenario in ESCENARIOS)) throw new Error(`Escenario desconocido: ${escenario}`);
  const perfil = val("perfil");
  if (perfil && !(perfil in PERFILES)) throw new Error(`Perfil desconocido: ${perfil}`);
  const cfg: Partial<Config> = perfil ? { ...PERFILES[perfil as Perfil] } : {};
  if (entero("semanas")) cfg.semanas = entero("semanas");
  if (entero("compromisos") !== undefined) cfg.compromisos = entero("compromisos");
  if (entero("semilla") !== undefined) cfg.semilla = entero("semilla");
  if (val("desde")) cfg.desde = val("desde");
  if (escenario) cfg.escenario = escenario as Escenario;
  return { cfg, salida: val("salida") ?? new URL("./salida", import.meta.url).pathname };
}

const { cfg, salida } = args();
const t0 = performance.now();
const sim = new Simulador(cfg);
await sim.correr((s, total) => {
  if (s % 4 === 0 || s === total) console.error(`semana ${s}/${total}`);
});
const datos = exportar(sim, performance.now() - t0);
await Deno.mkdir(salida, { recursive: true });
await Deno.writeTextFile(`${salida}/simulacion.json`, JSON.stringify(datos));
const md = resumenMd(datos);
await Deno.writeTextFile(`${salida}/resumen.md`, md);
console.log(md);
if (!datos.validacion.ok) Deno.exit(1);

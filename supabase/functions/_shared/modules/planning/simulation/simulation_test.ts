// Prueba corta de la simulación: el agente resiste datos masivos e inconsistentes sin romper sus límites.
// npx -y deno@2 test supabase/functions/_shared/modules/planning/simulation/
import { assert, assertEquals } from "jsr:@std/assert@1";
import { exportar } from "./results.ts";
import { Simulador } from "./simulator.ts";

Deno.test("simulación · 6 semanas en escenario inconsistente cumple todas las invariantes", async () => {
  const sim = await new Simulador({ semanas: 6, compromisos: 150, semilla: 7, escenario: "inconsistente" }).correr();
  const x = exportar(sim, 0);
  for (const c of x.validacion.checks) assert(c.ok, `${c.regla}: ${c.valor}`);
  assert(x.volumen.restricciones > 100);
  assert(Object.values(x.validacion.inconsistenciasInyectadas).reduce((s, n) => s + n, 0) > 10);
  assert(x.restricciones.some((r) => r.estado === "liberada"));
});

Deno.test("simulación · misma semilla, mismos datos", async () => {
  const a = exportar(await new Simulador({ semanas: 3, compromisos: 60, semilla: 11 }).correr(), 0);
  const b = exportar(await new Simulador({ semanas: 3, compromisos: 60, semilla: 11 }).correr(), 0);
  assertEquals(a.volumen, b.volumen);
  assertEquals(a.comparacion.total, b.comparacion.total);
});

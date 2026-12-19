// Agente 3 · Restricciones · Dueño: Mauricio
// Ver ideas/plan-maestro.md §4 (ficha 3). La lógica está en restricciones.ts (pedidos documentados ahí).
// El Gantt de la Obra A va empaquetado en gantt_obra_a.ts (se regenera con extraer_gantt.py).
import { servirAgente } from "../_shared/agente.ts";
import { repoSupabase } from "./repositorio.ts";
import { resolver } from "./restricciones.ts";

servirAgente("restricciones", (mision) => resolver(mision, repoSupabase()));

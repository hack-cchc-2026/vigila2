import { servirAgente } from "../_shared/agente.ts";
import { resolver } from "./aplicacion/resolver.ts";
import { demo } from "./infraestructura/demo.ts";
import { leerBodega } from "./infraestructura/repositorio.ts";

servirAgente("bodega", async (mision) => {
  const local = !Deno.env.get("SUPABASE_URL") && !Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!local || !mision.casoId.startsWith("demo-")) return resolver(mision, leerBodega);

  const r = await resolver(mision, () => Promise.resolve(demo));
  return { ...r, resumen: `[Demo] ${r.resumen}`, datos: { ...r.datos, demo: true } };
});

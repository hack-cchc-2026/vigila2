// Pruebas del agente Restricciones con el Gantt real de la Obra A y el seed de la demo.
// npx -y deno@2 test supabase/functions/restricciones/
import { assert, assertEquals, assertMatch } from "jsr:@std/assert@1";
import { Mision, Resultado } from "../_shared/contrato.ts";
import { diasHabilesEntre, finVentana, leerPredecesoras, sumarDiasHabiles, ventana } from "./gantt.ts";
import { GANTT_OBRA_A } from "./gantt_obra_a.ts";
import { NECESIDADES_SEED, repoMemoria } from "./memoria.ts";
import { evaluarEstado, fechaRequerida, impacto } from "./reglas.ts";
import { resolver } from "./restricciones.ts";

const mision = (pedido: string, contexto: Record<string, unknown> = {}) =>
  Mision.parse({ casoId: "demo-1", agente: "restricciones", pedido, contexto });

/** Lo que devolvería servirAgente: debe validar como Resultado del contrato. */
async function correr(repo: ReturnType<typeof repoMemoria>, pedido: string, contexto: Record<string, unknown> = {}) {
  const r = await resolver(mision(pedido, contexto), repo);
  return Resultado.parse({ ...r, casoId: "demo-1", agente: "restricciones" });
}

const PLANCHAS = "plancha-yeso-carton-15mm";

Deno.test("gantt · días hábiles como WORKDAY sin feriados", () => {
  assertEquals(sumarDiasHabiles("2027-12-15", -3), "2027-12-10"); // miércoles − 3 dh = viernes
  assertEquals(sumarDiasHabiles("2027-12-15", 9), "2027-12-28"); // 4.3.1: 10 dh terminan el 28-dic
  assertEquals(diasHabilesEntre("2027-12-15", "2027-12-28"), 9);
  assertEquals(diasHabilesEntre("2027-12-28", "2027-12-15"), -9);
  assertEquals(finVentana("2027-12-15", 2), "2027-12-28");
  assertEquals(leerPredecesoras("20FC, 36FC-5"), [{ id: 20, tipo: "FC", desfase: 0 }, { id: 36, tipo: "FC", desfase: -5 }]);
});

Deno.test("gantt · datos de la demo coinciden con la Carta Gantt", () => {
  const a = GANTT_OBRA_A.actividades.find((x) => x.edt === "4.3.1")!;
  assertEquals([a.inicio, a.holgura, a.critica], ["2027-12-15", 59, false]);
  const b = GANTT_OBRA_A.actividades.find((x) => x.edt === "3.17")!;
  assertEquals([b.inicio, b.holgura, b.critica], ["2027-12-15", 0, true]);
  const edts = ventana(GANTT_OBRA_A, "2027-12-15").map((x) => x.edt);
  assert(edts.includes("4.3.1") && edts.includes("3.17"));
});

Deno.test("reglas · fecha requerida, estado e impacto", () => {
  assertEquals(fechaRequerida("2027-12-15", 3).fecha, "2027-12-10");
  assertEquals(fechaRequerida("2027-12-15", null).fecha, "2027-12-15");
  assertEquals(evaluarEstado({ fecha: "2027-12-15", hoy: "2027-12-15", problema: true }), "en_riesgo");
  assertEquals(evaluarEstado({ fecha: "2028-01-31", hoy: "2027-12-15", problema: true }), "abierta");
  assertEquals(evaluarEstado({ fecha: "2027-12-14", hoy: "2027-12-15", problema: false }), "en_riesgo"); // vencida
  assertEquals(evaluarEstado({ actual: "liberada", fecha: "2027-12-01", hoy: "2027-12-15", problema: true }), "liberada");
  const a = GANTT_OBRA_A.actividades.find((x) => x.edt === "4.3.1")!;
  assertEquals(impacto(a, 3).afectaTermino, false);
  assertEquals(impacto(a, 60).afectaTermino, true);
  const b = GANTT_OBRA_A.actividades.find((x) => x.edt === "3.17")!;
  assertEquals(impacto(b, 1).afectaTermino, true);
});

Deno.test("demo · faltan 20 planchas → restricción en riesgo con holgura, sin inventar el plazo", async () => {
  const repo = repoMemoria();
  // Lo que entrega Bodega en el evento faltante_previsto (sin actividad: se busca en `necesidades`).
  const r = await correr(repo, "faltante_previsto", { material: PLANCHAS, necesita: 120, stock: 130, reservado: 30, faltan: 20 });

  assertEquals(repo.filas.length, 1);
  const f = repo.filas[0];
  assertEquals([f.tipo, f.actividad, f.estado, f.fecha_requerida, f.zona_id, f.responsable], [
    "material", "4.3.1", "en_riesgo", "2027-12-15", "piso-3", "bodega",
  ]);
  assertMatch(r.resumen, /Faltan 20 de plancha-yeso-carton-15mm para 4\.3\.1/);
  assertMatch(r.resumen, /59 días hábiles de holgura/);
  assert(r.evidencia.includes("gantt:4.3.1"));
  assertEquals(r.requierePersona, false);
  assertEquals(repo.eventos.map((e) => e.tipo), ["restriccion_creada", "restriccion_en_riesgo"]);
  assertEquals(repo.preguntas.length, 1); // pregunta el plazo de entrega
  assertMatch(repo.preguntas[0].texto, /días hábiles/);

  // Repetir el evento no duplica la restricción ni la pregunta.
  await correr(repo, "faltante_previsto", { material: PLANCHAS, faltan: 20 });
  assertEquals(repo.filas.length, 1);
  assertEquals(repo.preguntas.length, 1);
});

Deno.test("demo · con plazo de entrega calcula fecha requerida e impacto", async () => {
  const repo = repoMemoria();
  const r = await correr(repo, "faltante_previsto", { material: PLANCHAS, actividad: "4.3.1", faltan: 20, plazoEntregaDh: 3 });
  const datos = r.datos as { fechaRequerida: string; llegadaEstimada: string; impacto: { atrasoDh: number; afectaTermino: boolean } };
  assertEquals(datos.fechaRequerida, "2027-12-10"); // 15-dic − 3 dh
  assertEquals(datos.llegadaEstimada, "2027-12-20");
  assertEquals(datos.impacto.atrasoDh, 3);
  assertEquals(datos.impacto.afectaTermino, false); // 3 dh caben en 59 de holgura
  assertEquals(repo.filas[0].estado, "en_riesgo"); // la fecha requerida ya pasó
  assertEquals(repo.preguntas.length, 0);
});

Deno.test("ruta crítica · 3.17 sin holgura", async () => {
  const repo = repoMemoria();
  const r = await correr(repo, "faltante_previsto", { material: "fierro-a630-12mm", faltan: 500, unidad: "kg" });
  assertEquals(repo.filas[0].actividad, "3.17");
  assertMatch(r.resumen, /ruta crítica/);
});

Deno.test("recepción parcial · guía de 12 deja 8 pendientes y no libera", async () => {
  const repo = repoMemoria();
  await correr(repo, "faltante_previsto", { material: PLANCHAS, faltan: 20 });
  const r = await correr(repo, "guia_recibida", {
    tipo: "guia",
    numero: "1234",
    items: [{ material: PLANCHAS, cantidad: 12, unidad: "un" }],
    faltan: 8,
  });
  assertEquals(r.requierePersona, false);
  assertMatch(repo.filas[0].descripcion, /^Faltan 8 /);
  assert(repo.filas[0].evidencia.includes("guia:1234"));
  assertEquals(repo.filas[0].estado, "en_riesgo");
});

Deno.test("liberar · Bodega confirma, se propone, y solo la firma libera", async () => {
  const repo = repoMemoria();
  await correr(repo, "faltante_previsto", { material: PLANCHAS, faltan: 20 });
  const id = repo.filas[0].id;

  // Sin firma ni evidencia: pide evidencia, no libera.
  const sinEvidencia = await correr(repo, "liberar_restriccion", { restriccionId: id });
  assertEquals(sinEvidencia.requierePersona, false);
  assertEquals(repo.filas[0].estado, "en_riesgo");

  // Bodega recalcula: faltan 0 → propuesta que firma una persona.
  const propuesta = await correr(repo, "faltante_previsto", { material: PLANCHAS, faltan: 0 });
  assertEquals(propuesta.requierePersona, true);
  assertMatch(propuesta.resumen, /no autoriza iniciar la faena/);
  assertEquals(repo.filas[0].estado, "en_riesgo");

  // El contexto no basta: la decisión se lee de `aprobaciones`.
  const inexistente = await correr(repo, "aprobacion_resuelta", { id: "apr-x", decision: "aprobada", restriccionId: id });
  assertMatch(inexistente.resumen, /No encontré la aprobación/);
  assertEquals(repo.filas[0].estado, "en_riesgo");

  // Lo que inserta el orquestador: propuesta = { resultados }.
  repo.aprobaciones.push({ id: "apr-1", caso_id: "demo-1", decision: null, propuesta: { resultados: [{ agente: "restricciones", datos: propuesta.datos }] } });
  await correr(repo, "aprobacion_resuelta", { id: "apr-1", decision: "aprobada" }); // aún sin decisión en la base
  assertEquals(repo.filas[0].estado, "en_riesgo");

  repo.aprobaciones[0].decision = "rechazada";
  await correr(repo, "aprobacion_resuelta", { id: "apr-1" });
  assertEquals(repo.filas[0].estado, "en_riesgo");

  repo.aprobaciones[0].decision = "aprobada";
  const firmada = await correr(repo, "aprobacion_resuelta", { id: "apr-1" });
  assertEquals(repo.filas[0].estado, "liberada");
  assert(repo.filas[0].evidencia.includes("aprobacion:apr-1"));
  assert(firmada.evidencia.includes("aprobacion:apr-1"));
  assertEquals(repo.eventos.at(-1)?.tipo, "restriccion_liberada");
});

Deno.test("aprobación · solo libera lo que estaba en la propuesta firmada", async () => {
  const repo = repoMemoria();
  await correr(repo, "faltante_previsto", { material: PLANCHAS, faltan: 20 });
  await correr(repo, "faltante_previsto", { material: "fierro-a630-12mm", faltan: 100 });
  const [planchas, fierro] = repo.filas;
  repo.aprobaciones.push({
    id: "apr-2", caso_id: "demo-1", decision: "aprobada",
    propuesta: { resultados: [{ agente: "restricciones", datos: { propuesta: { restricciones: [planchas.id] } } }] },
  });
  await correr(repo, "aprobacion_resuelta", { id: "apr-2", restriccionId: fierro.id });
  assertEquals(repo.filas.find((f) => f.id === planchas.id)!.estado, "liberada");
  assertEquals(repo.filas.find((f) => f.id === fierro.id)!.estado, "en_riesgo");
});

Deno.test("no inventa · sin reservas conocidas pregunta en vez de calcular", async () => {
  const repo = repoMemoria();
  const r = await correr(repo, "faltante_previsto", { material: PLANCHAS, necesita: 120, stock: 130 });
  assertEquals(r.requierePersona, false);
  assertEquals(repo.filas.length, 0);
  assertEquals(repo.preguntas.length, 1);
});

Deno.test("recepción · mismo material en dos actividades pregunta a cuál corresponde", async () => {
  const repo = repoMemoria([
    ...NECESIDADES_SEED,
    { actividad: "4.4.1", descripcion: "Tabiquería y shafts piso 4", material: PLANCHAS, cantidad: 120, fecha: "2027-12-28", zona_id: null },
  ]);
  await correr(repo, "faltante_previsto", { material: PLANCHAS, actividad: "4.3.1", faltan: 20 });
  await correr(repo, "faltante_previsto", { material: PLANCHAS, actividad: "4.4.1", faltan: 50 });
  const r = await correr(repo, "guia_recibida", { items: [{ material: PLANCHAS }], faltan: 0 });
  assertEquals(r.requierePersona, false);
  assertMatch(repo.preguntas.at(-1)!.texto, /A qué actividad/);
  // Con la actividad indicada sí propone.
  const ok = await correr(repo, "guia_recibida", { tipo: "guia", numero: "77", items: [{ material: PLANCHAS }], actividad: "4.3.1", faltan: 0 });
  assertEquals(ok.requierePersona, true);
  assertEquals((ok.datos as { propuesta: { restricciones: string[] } }).propuesta.restricciones.length, 1);
});

Deno.test("riesgo al día · un faltante lejano pasa a en riesgo al acercarse", async () => {
  const repo = repoMemoria();
  await correr(repo, "faltante_previsto", { material: PLANCHAS, faltan: 20, fecha: "2027-11-15" });
  assertEquals(repo.filas[0].estado, "abierta"); // faltan > 5 dh
  await correr(repo, "revisar_vencimientos", { fecha: "2027-12-09" });
  assertEquals(repo.filas[0].estado, "en_riesgo");
});

Deno.test("privacidad y límites · rol fuera del catálogo y entradas inválidas", async () => {
  const repo = repoMemoria();
  await correr(repo, "aviso_creado", { id: "av-2", que: "Falta plano de shafts", zona_id: "piso-3", rol: "Juan Pérez" });
  assertEquals(repo.filas[0].responsable, "oficina técnica");
  const r = await correr(repo, "listar_en_riesgo", { fecha: "2027-02-31", semanas: 9999 });
  assertEquals((r.datos as { desde: string; hasta: string }).desde, "2027-12-15");
  assertEquals((r.datos as { hasta: string }).hasta, "2027-12-28");
});

Deno.test("reunión semanal · lookahead del Gantt, idempotente y ordenado", async () => {
  const repo = repoMemoria();
  const r = await correr(repo, "reunion_semanal", {
    compromisos: [
      { actividad: "4.4.1", tipo: "informacion", descripcion: "Plano de shafts piso 4 revisado por la OT", responsable: "oficina técnica" },
      { actividad: "4.4.1", tipo: "no-existe", descripcion: "x" },
    ],
  });
  const datos = r.datos as {
    planilla: { tipo: string; actividad: string; estado: string }[];
    indicadores: { actividades: number; pendientes: number };
    importacion: { creadas: number; invalidos: unknown[] };
  };
  const tipos = new Set(repo.filas.map((f) => `${f.tipo}:${f.actividad}`));
  assert(tipos.has("material:4.3.1") && tipos.has("material:3.17"));
  assert(tipos.has("actividad_previa:4.4.1")); // 4.4.1 espera a 3.17 y 4.3.1
  assert(tipos.has("informacion:4.4.1"));
  // 4.4.1 = 21FC, 41FC-5: 3.17 debe terminar el día hábil anterior; 4.3.1 puede terminar hasta 4 dh después del inicio.
  const previa = (edt: string) => repo.filas.find((f) => f.tipo === "actividad_previa" && f.evidencia.includes(`predecesora:${edt}`) && f.actividad === "4.4.1")!;
  assertEquals(previa("3.17").fecha_requerida, "2027-12-27");
  assertEquals(previa("4.3.1").fecha_requerida, "2028-01-03");
  assertEquals(datos.importacion.invalidos.length, 1);
  assertEquals(datos.planilla.length, repo.filas.length);
  assertEquals(datos.planilla[0].estado, "en_riesgo");

  const antes = repo.filas.length;
  await correr(repo, "reunion_semanal");
  assertEquals(repo.filas.length, antes); // no duplica

  const lectura = await correr(repo, "listar_en_riesgo");
  assertEquals((lectura.datos as { planilla: unknown[] }).planilla.length, antes);
});

Deno.test("vencimientos · escala con pregunta al responsable", async () => {
  const repo = repoMemoria();
  await correr(repo, "reunion_semanal");
  const material = repo.filas.find((f) => f.tipo === "material" && f.actividad === "4.3.1")!;
  assertEquals(material.estado, "abierta"); // sin problema conocido todavía
  const r = await correr(repo, "revisar_vencimientos", { fecha: "2027-12-16" });
  assertEquals(repo.filas.find((f) => f.id === material.id)!.estado, "en_riesgo");
  assert((r.datos as { escaladas: number }).escaladas >= 1);
  assert(repo.preguntas.some((p) => p.texto.includes("¿está resuelta?")));
});

Deno.test("aviso de terreno · se vuelve restricción del frente", async () => {
  const repo = repoMemoria();
  const r = await correr(repo, "aviso_creado", { id: "av-1", que: "Llegó fierro de otro diámetro", zona_id: "piso-7", tipo: "material", rol: "bodega" });
  assertEquals(repo.filas[0].actividad, "3.17");
  assertEquals(repo.filas[0].estado, "en_riesgo");
  assertMatch(r.resumen, /otro diámetro/);
});

Deno.test("avance reportado · predecesora terminada propone liberar", async () => {
  const repo = repoMemoria();
  await correr(repo, "reunion_semanal");
  const r = await correr(repo, "avance_reportado", { actividad: "3.17", avance: 100 });
  assertEquals(r.requierePersona, true);
  assert((r.datos as { propuesta: { restricciones: string[] } }).propuesta.restricciones.length >= 1);
});

Deno.test("propuestas · no pide dos firmas a la vez y vuelve a proponer tras un rechazo", async () => {
  const repo = repoMemoria();
  await correr(repo, "faltante_previsto", { material: PLANCHAS, faltan: 20 });
  const primera = await correr(repo, "faltante_previsto", { material: PLANCHAS, faltan: 0 });
  assertEquals(primera.requierePersona, true);
  const repetida = await correr(repo, "faltante_previsto", { material: PLANCHAS, faltan: 0 });
  assertEquals(repetida.requierePersona, false);
  assertMatch(repetida.resumen, /esperando la firma/);

  repo.aprobaciones.push({ id: "apr-r", caso_id: "demo-1", decision: "rechazada", propuesta: { resultados: [{ datos: primera.datos }] } });
  await correr(repo, "aprobacion_resuelta", { id: "apr-r" });
  const otra = await correr(repo, "faltante_previsto", { material: PLANCHAS, faltan: 0 });
  assertEquals(otra.requierePersona, true);
});

Deno.test("propuestas · sin evidencia documental no se propone liberar", async () => {
  const repo = repoMemoria();
  await correr(repo, "reunion_semanal");
  const previa = repo.filas.find((f) => f.tipo === "actividad_previa")!;
  const r = await correr(repo, "registrar_evidencia", { restriccionId: previa.id, suficiente: true });
  assertEquals(r.requierePersona, false);
  assertEquals(previa.estado === "liberada", false);
});

Deno.test("reunión semanal · reimportar corrige la fecha de una actividad previa ya registrada", async () => {
  const repo = repoMemoria();
  await correr(repo, "reunion_semanal");
  const f = repo.filas.find((x) => x.tipo === "actividad_previa" && x.actividad === "4.4.1" && x.evidencia.includes("predecesora:4.3.1"))!;
  f.fecha_requerida = "2027-12-28"; // fecha antigua (antes del ajuste por desfase)
  await correr(repo, "reunion_semanal");
  assertEquals(f.fecha_requerida, "2028-01-03");
});

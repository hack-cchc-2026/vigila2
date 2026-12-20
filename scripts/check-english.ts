// Flags Spanish in code: file names, identifiers, CSS classes and comments.
// UI copy is allowed: string literals and JSX text are never checked.
//
//   node scripts/check-english.ts [path ...]   # default: the whole repo
//   node scripts/check-english.ts --summary    # counts per file only
//
// Exit code 1 when something is found. Silence a reviewed exception with a
// `lang-ok` comment on the same line or the line above (proper nouns, external data).
// Needs the web dependencies (TypeScript): `npm --prefix apps/web install`.

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const ts = createRequire(join(ROOT, "apps/web/package.json"))("typescript") as typeof import("typescript");

// Paths that stay as they are: history, local lab, generated output, applied migrations.
const SKIP = [/^ideas\//, /^_laboratorio\//, /(^|\/)node_modules\//, /(^|\/)dist\//, /^supabase\/migrations\//, /\/output\//];
const CODE = /\.(ts|tsx|mts|cts|js|mjs|cjs|css|py)$/;

// Spanish words seen in this repo. Words that are also English (or common
// abbreviations, like "sin" or "del") are left out on purpose.
const SPANISH = new Set(`
abajo abierta abiertas abierto abiertos abrir acceso accion acciones aceptar acera acopio acopios activa activas activo
activos actividad actividades actual actualizado actualizar admite afecta agendar agente agentes agregar ajustar ajuste
ajustes alerta alertas alto amarilla amarillas amarillo ambar ancho anclas anillo animar anterior antes anticipacion aplicar
aprobacion aprobaciones aprobada aprobado arbol aristas arriba asignar asistente atender atraso auditar auditoria auditorias
automatica autoriza avance avances avanzar aviso avisos ayer azar bajar banda barra barras barrido bitacora bodega boton
burbuja buscar caja cajas calculo calcular calidad camara camaras cambiar cambio cambios camino camion camiones candidatas
cantidad cantidades capa capataces capataz carga cargar cargando caso casos catalogo centro cerrada cerrado cierre clase
clasificar clave claves cliente clientes codificar cola comando comparacion comparada comparar completa compromiso
compromisos con configuracion configurar confirmado confirmar consulta consultado consultar consumido contar contenedor
contenido conteo contestar contexto controles conversacion copa copia corregida correr corrimiento corte corto creadas
creado crear critica critico criticos crudo cuadrilla cuadrillas cuando cuantos cubierta cubierto cuenta cuerpo curva
datos decidido decidir defecto dentro deptos descarga descripcion desde desfase despacho destinatarios destino destinos
destruido destruir desviado desvio detalle deteccion detectar detencion dias dibujo dictado diferencia dinamica disponible
disponibles distribucion documento documentos duda duplicadas duracion edificio eje ejes elegida elegido elegir empezar
empezo enlace enlaces entero entidad entidades entorno entrada entre entrega entregas enviado enviados enviando enviar
equipo errores escaladas escena escenario escenarios escribe escuchar esfuerzo espacio espera esperada esperado esquema
estado estados estilo estimada etiqueta etiquetas evaluar evento eventos evidencia evidencias existencia existencias
exportacion exportar exteriores externa extraer extremo faena faenas falla fallas fallo falsa falta faltan faltante
faltantes fase fecha fechas ficha fichas ficticio fierro fijar fila filas filtro firma firmada firmado firmados firmar flujo
flujos foto fotos frente frentes fuente fuera futuras generado generar geometria geometrias grafo grupo grupos guardado
guardar guia guias habil habiles hablar hace haz hechos herramienta herramientas historia historial holgura hora horas
horizonte hoy icono iconos igual iguales imagen impacto importa importacion importar incluye inconsistencia inconsistencias
inconsistente indebidas indicador indicadores inexistente informacion informe informes inicial iniciar inicio insertar
instante instrucciones intervalo invalidos inventario inyectadas jefe largo lector lectura leer leido leidos leyenda
liberacion liberaciones liberada liberadas liberado liberar limpiar limpio linea lineas lista listas llamada llamadas
llamar llega llegada lunes luz malla mallas mano mapa mapas marca marco margen masivo mastil materiales medio medios
memoria mensaje mensajes meses mezcla minimo mision mitad modelo modo montaje mostrar motivo mover movimiento movimientos
necesidad necesidades necesita neto nombre nombres nota notas nucleo nueva nuevas nuevo nuevos numero numeros objetivo
objeto obra obras observada obstaculos opacidad opciones orden origen origenes originales orquestador otra otras otro
otros oyendo parametros parar parcela parcial pares paro paros parte partida pasar paso pasos pausa pausada pedido pedidos
pedir peligro pendiente pendientes peor perfil perfiles permiso persona personas pesos pila pines piso pisos plancha
planchas planificar planilla plano planos planta plantillas plazo poligono por porcentaje porque posteriores predecesora
predecesoras pregunta preguntar preguntas preparar presentar presupuesto preventivo previa previas primera prioridad
problema procedencia programa programar proponer propuesta propuestas proveedor proyeccion proyecciones proyectado
proyectar publica publicar pulso punto puntos que quitar raiz rango rapidas realista receta recetas rechazada rechazo
recibido recibir recepcion reconocedor recurso redactar referencia registrado registrar regla reglas reinicio reja reloj
remitente rendimiento repetida reposicion requerida requeridas reserva reservado respaldado respaldo responde responder
responsable respuesta respuestas restante restantes resto restriccion restricciones resuelto resultado resultados resumen
retorno reunion reuniones revisa revisada revisar revision riesgo riesgos roja rojas rojo rojos rol ronda rondas ruta rutas
saco sacos saldo saldos salida salidas salir secreto seguimiento seguridad semaforo semana semanal semanas semilla serie
servicios sesion siguiente signo simulacion simulado simulador simulando sistema sitio soltar suficiente suma sumar
supuesto tablas tarjeta tarjetas techo tecla telefono tempranas terminada termino terreno texto textos tipo tipos titulo
todas todos torre tras triangulos tronco tubo ultima ultimo unicos unidad unidades unir usa vaciar vale vales valida
validacion validar valido valor valores variar veces vencida vencidas ventana verde viajeros viajes vista vistas vistos
viva vivas vivo voz yeso zona zonas
`.trim().split(/\s+/));

// Spanish function words: two different ones in a comment mark it as Spanish.
const STOPWORDS = /\b(que|los|las|para|con|una|del|por|cuando|hay|sin|el|la|de|se|es|lo|al|si|no|ya|y|en|cada|desde|sobre|como|su)\b/gi;
// a lowercase word with an accent (a capitalized proper name does not count) or inverted punctuation
const ACCENT = /(?:^|[^\p{L}])\p{Ll}\p{L}*?[áéíóúñ]|[¿¡]/u;

type Finding = { file: string; line: number; kind: "file" | "identifier" | "class" | "comment"; text: string; words: string[] };

const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const words = (name: string) =>
  name.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2").split(/[^A-Za-zÀ-ÿ]+/).map(fold).filter(Boolean);
const spanishWords = (name: string) => words(name).filter((w) => SPANISH.has(w));
const isSpanishComment = (text: string) => {
  const body = text.replace(/https?:\/\/\S+|`[^`]*`|"[^"]*"|«[^»]*»/g, " "); // quoted UI copy and URLs don't count
  const hits = new Set((body.match(STOPWORDS) ?? []).map((w) => w.toLowerCase()));
  hits.delete("no"); // also English
  return ACCENT.test(body) || new Set([...hits, ...words(body).filter((w) => SPANISH.has(w))]).size >= 2;
};

function listFiles(args: string[]): string[] {
  const all = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], { cwd: ROOT, encoding: "utf8" })
    .split("\n").filter((f) => f && existsSync(join(ROOT, f)));
  const wanted = args.map((a) => {
    const path = relative(ROOT, resolve(a)).replace(/\\/g, "/").replace(/\/$/, "");
    if (path && !all.some((f) => f === path || f.startsWith(path + "/"))) throw new Error(`No files to check under ${a}`);
    return path;
  });
  return all.filter((f) =>
    !SKIP.some((r) => r.test(f)) &&
    (!wanted.length || wanted.some((w) => w === "" || f === w || f.startsWith(w + "/")))
  );
}

function checkTs(file: string, src: string, out: Finding[]) {
  const kind = file.endsWith("x") ? ts.ScriptKind.TSX : file.endsWith("js") || file.endsWith("mjs") ? ts.ScriptKind.JS : ts.ScriptKind.TS;
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, kind);
  const line = (pos: number) => sf.getLineAndCharacterOfPosition(pos).line + 1;
  const seenIds = new Set<string>();
  const seenComments = new Set<number>();
  const checkClasses = (n: import("typescript").Node) => {
    // strings compared in a condition (kind === "...") are values, not classes
    if (ts.isBinaryExpression(n) && /^[=!]==?$/.test(n.operatorToken.getText(sf))) return;
    if (ts.isElementAccessExpression(n)) return;
    if (ts.isStringLiteralLike(n) || ts.isTemplateLiteralToken(n)) {
      for (const cls of n.text.split(/\s+/).filter(Boolean)) {
        const w = spanishWords(cls);
        if (w.length && !seenIds.has("." + cls)) {
          seenIds.add("." + cls);
          out.push({ file, line: line(n.getStart(sf)), kind: "class", text: cls, words: w });
        }
      }
    }
    ts.forEachChild(n, checkClasses);
  };
  const visit = (n: import("typescript").Node) => {
    if (ts.isIdentifier(n) || ts.isPrivateIdentifier(n)) {
      const w = spanishWords(n.text);
      const key = `${n.text}`;
      if (w.length && !seenIds.has(key)) {
        seenIds.add(key);
        out.push({ file, line: line(n.getStart(sf)), kind: "identifier", text: n.text, words: w });
      }
    }
    // className="..." and className={...} hold CSS class names: code, not copy
    if (ts.isJsxAttribute(n) && n.name.getText(sf) === "className" && n.initializer) checkClasses(n.initializer);
    ts.forEachChild(n, visit);
  };
  visit(sf);
  // Comments are trivia of tokens (also of "}" or end of file), so walk every token.
  const tokens = (n: import("typescript").Node) => {
    const kids = n.kind === ts.SyntaxKind.JsxText ? [] : n.getChildren(sf);
    if (!kids.length) {
      for (const r of [...(ts.getLeadingCommentRanges(src, n.pos) ?? []), ...(ts.getTrailingCommentRanges(src, n.end) ?? [])]) {
        if (seenComments.has(r.pos)) continue;
        seenComments.add(r.pos);
        const text = src.slice(r.pos, r.end);
        if (isSpanishComment(text)) out.push({ file, line: line(r.pos), kind: "comment", text: text.replace(/\s+/g, " ").slice(0, 120), words: [] });
      }
    }
    kids.forEach(tokens);
  };
  tokens(sf);
}

function checkCss(file: string, src: string, out: Finding[]) {
  const lineAt = (i: number) => src.slice(0, i).split("\n").length;
  for (const m of src.matchAll(/\/\*[\s\S]*?\*\//g)) {
    if (isSpanishComment(m[0])) out.push({ file, line: lineAt(m.index!), kind: "comment", text: m[0].replace(/\s+/g, " ").slice(0, 120), words: [] });
  }
  const code = src.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " ")).replace(/"[^"\n]*"|'[^'\n]*'/g, '""');
  const seen = new Set<string>();
  for (const m of code.matchAll(/(?:\.|--)(-?[A-Za-z_][\w-]*)/g)) {
    const w = spanishWords(m[1]);
    if (w.length && !seen.has(m[0])) {
      seen.add(m[0]);
      out.push({ file, line: lineAt(m.index!), kind: "class", text: m[0], words: w });
    }
  }
}

function checkPy(file: string, src: string, out: Finding[]) {
  const lines = src.split("\n");
  const seen = new Set<string>();
  let inDoc = false;
  lines.forEach((raw, i) => {
    let l = raw;
    if (inDoc) { if (/"""|'''/.test(l)) inDoc = false; return; }
    if (/^\s*[rRbBuUfF]*("""|''')/.test(l) && !/("""|''').*("""|''')/.test(l)) { inDoc = true; return; }
    const hash = l.replace(/"[^"]*"|'[^']*'/g, (s) => " ".repeat(s.length)).indexOf("#");
    if (hash >= 0) {
      const c = l.slice(hash);
      if (isSpanishComment(c)) out.push({ file, line: i + 1, kind: "comment", text: c.slice(0, 120), words: [] });
      l = l.slice(0, hash);
    }
    l = l.replace(/[rRbBuUfF]*("""|'''|"|')(?:\\.|(?!\1).)*\1/g, " ");
    for (const id of l.match(/[A-Za-z_]\w*/g) ?? []) {
      const w = spanishWords(id);
      if (w.length && !seen.has(id)) { seen.add(id); out.push({ file, line: i + 1, kind: "identifier", text: id, words: w }); }
    }
  });
}

function main() {
  const args = process.argv.slice(2);
  const summary = args.includes("--summary");
  const files = listFiles(args.filter((a) => !a.startsWith("--")));
  const found: Finding[] = [];
  for (const file of files) {
    // file and folder names
    const w = file.split("/").flatMap((seg) => spanishWords(seg.replace(/\.[^.]+$/, "")));
    const src = CODE.test(file) ? readFileSync(join(ROOT, file), "utf8") : "";
    const okFile = /lang-ok/.test(src.split("\n").slice(0, 5).join("\n"));
    if (w.length && !okFile) found.push({ file, line: 1, kind: "file", text: file, words: w });
    if (!src) continue;
    const local: Finding[] = [];
    if (file.endsWith(".css")) checkCss(file, src, local);
    else if (file.endsWith(".py")) checkPy(file, src, local);
    else checkTs(file, src, local);
    const lines = src.split("\n");
    found.push(...local.filter((f) => !/lang-ok/.test(lines[f.line - 1] ?? "") && !/lang-ok/.test(lines[f.line - 2] ?? "")));
  }

  const byFile = new Map<string, Finding[]>();
  for (const f of found) byFile.set(f.file, [...(byFile.get(f.file) ?? []), f]);
  for (const [file, list] of byFile) {
    if (summary) {
      const c = (k: Finding["kind"]) => list.filter((f) => f.kind === k).length;
      console.log(`${file}\t${c("identifier") + c("class")} names\t${c("comment")} comments${c("file") ? "\tfile name" : ""}`);
      continue;
    }
    for (const f of list) {
      const why = f.words.length ? ` (${f.words.join(", ")})` : "";
      console.log(`${f.file}:${f.line}: ${f.kind} ${f.kind === "comment" ? f.text : `'${f.text}'`}${why}`);
    }
  }
  const files_ = byFile.size;
  console.log(found.length
    ? `\n${found.length} Spanish names or comments in ${files_} of ${files.length} files. Translate them, or mark a reviewed exception with lang-ok.`
    : `English OK: ${files.length} files checked.`);
  process.exitCode = found.length ? 1 : 0;
}

main();

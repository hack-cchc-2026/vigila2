# Vigila2 · instrucciones para agentes de código (Pi, Claude, etc.)

Hack CChC 2026 · Track 02 «Agentes para la obra». Repo **público**. Entrega: domingo 20-dic-2026 antes de las 14:00.
Plan completo: `ideas/plan-maestro.md` · Cómo partir: `EMPEZAR.md`.

## Regla de oro

Para la persona en obra, **un botón**: habla o saca una foto, y firma. Los agentes miran, cuentan, cruzan, preguntan y proponen.
Si dudas entre dos diseños, gana el que deja menos trabajo a la persona.

## Sistema

Un orquestador + 6 agentes, cada uno una Supabase Edge Function (Deno + TypeScript):

| Función | Agente | Dueño |
|---|---|---|
| `supabase/functions/orquestador` | Reparte, consolida en una voz, holgura del Gantt, pide la firma | Todos |
| `supabase/functions/vigia` + `apps/web` | Mapa 2D/3D + cámara del acopio | Exequiel |
| `supabase/functions/bodega` | Disponible neto, faltantes, pedidos en borrador | Cristofer |
| `supabase/functions/restricciones` | Reunión semanal + Gantt, sigue cada restricción | Mauricio |
| `supabase/functions/aviso` | Error, duda o riesgo por voz o foto, cultura justa | Matías |
| `supabase/functions/escaneo` | Guías, vales, facturas, QR, planos y avance con foto | Mauricio |
| `supabase/functions/whatsapp` | WhatsApp de la obra con Kapso: entra, clasifica, responde, reporte 18:00 | Matías |
| `supabase/functions/informe` | Responde "¿cómo vamos?" con datos de la base (web, voz y WhatsApp) | Exequiel |

Trabaja solo en la carpeta del agente que te pidieron. No toques la de otro dueño sin que lo pidan.

## Contrato (no lo cambies sin un PR propio)

- Tablas: `supabase/migrations/20261219000000_contrato.sql` (zonas, inventario, necesidades, movimientos, restricciones, avisos, preguntas, aprobaciones, eventos, auditoria).
- Tipos Zod: `supabase/functions/_shared/contrato.ts` → `Mision` (lo que pide el orquestador) y `Resultado` (lo que devuelve el agente: `resumen`, `datos`, `evidencia`, `requierePersona`).
- Cada agente se sirve con `servirAgente(nombre, resolver)` de `_shared/agente.ts`. Solo implementas `resolver(mision)`.
- Cliente de base de datos: `db()` de `_shared/supabase.ts` (service role, solo en el servidor).
- `zonas.poligono`: metros, origen en el cruce eje 1 / eje A de la Obra A; x hacia el eje 9, y hacia el eje D.

**Diego:** presentación, guion y demo (`ideas/presentacion-*.html`). Roles reestructurados el 19-dic-2026: `canal` se separó en `escaneo` y `whatsapp`.

### Contratos que ya usa la web

- `escaneo` · `pedido: "escanear_documento"`, `contexto.imagen` (dataURL JPEG) → `Resultado.datos` = `{tipo, numero, proveedor, fecha, items:[{material,cantidad,unidad}], confianza}`.
- `whatsapp` · mensaje con una pregunta → POST a `functions/v1/informe` con `{pregunta}` → `{texto}`; `whatsapp` reenvía `texto` por Kapso. Si es un error o riesgo → evento `aviso_recibido`; si es una foto de guía → `escaneo`.

## Modelo y parte agéntica

- El modelo es Claude, con el SDK oficial, y se usa solo a través de `supabase/functions/_shared/llm.ts`:
  `extraer(esquema, {...})` (texto o foto → objeto validado), `redactar({...})` (texto) y `conHerramientas({...})` (el modelo consulta tus funciones).
- Los esquemas que van al modelo usan el `z` que exporta `llm.ts` (Zod 4). El contrato sigue en Zod 3.
- Modelo por defecto `claude-opus-5-5` (secreto `MODELO_AGENTES`). Clave en `ANTHROPIC_API_KEY`. Sin clave, `hayLLM()` es false y el agente devuelve su demo.
- Las cuentas (stock neto, faltantes, holguras) las hace el código, no el modelo.
- Orquestador: `orquestador/grafo.ts` (LangGraph.js: reparte, una voz, `interrupt()` para la firma). `index.ts` sigue con la versión 0 hasta tener el checkpointer Postgres.
- Mapa de quién escribe dónde: pestaña **Arquitectura** de la web (`?vista=arq`).

## Límites de los agentes (no negociables)

- Proponer sí; **comprar, liberar faenas, cambiar stock oficial o reasignar cuadrillas lo firma una persona** (`requierePersona: true` → tabla `aprobaciones`).
- Todo resultado lleva `evidencia` (foto, guía, fila del Gantt). Si falta un dato, se pregunta a la persona: no se inventa.
- La cámara encuadra material, **nunca identifica personas**. Avisos con cultura justa: se miran avisos, no personas.

## Comandos

```bash
# agentes (Deno vía npx; no hace falta instalar nada)
npx -y deno@2 check supabase/functions/<agente>/index.ts
npx supabase functions serve <agente> --env-file .env
curl -X POST http://localhost:54321/functions/v1/<agente> -H "Content-Type: application/json" \
  -d '{"casoId":"demo-1","agente":"<agente>","pedido":"faltante_previsto","contexto":{}}'

# pruebas del modelo (API simulada) y del grafo
npx -y deno@2 test --allow-env --allow-read --allow-net --allow-sys supabase/functions/_shared/ supabase/functions/orquestador/

# web (React + Vite)
cd apps/web && npm install && npm run dev      # ?vista=3d para el mapa 3D de Libera
(cd apps/web && npm run build)                              # revisa tipos y compila; tsc solo existe dentro de apps/web
(cd apps/web && npm run camaras)                            # red de cámaras: abierto a la WiFi y enlazado con los otros notebooks
```

Antes de decir «listo»: corre el check o el build de lo que tocaste y prueba el caso de la demo.

## Datos de la demo

Obra A · Edificio Mirador Los Aromos (ficticia), corte del Gantt 15-dic-2027. Fuentes en `ideas/recursos/`.
Caso principal: tabiquería piso 3 necesita 120 planchas; 130 en stock − 30 reservadas = faltan 20; la cámara ve salir un pallet; el capataz responde; el orquestador propone; el jefe de obra firma.

## Git y seguridad (obligatorio)

- Rama nueva por tarea (`agente/<nombre>`, `idea/<tema>`), commits pequeños, PR a `main`. Antes de subir: `git pull` de `main`.
- **Nunca** `git push --force`, nunca subir `.env`, claves, tokens ni números de teléfono. Las claves van en `.env` (ignorado) o `npx supabase secrets set`.
- Sin datos personales reales: el repo es público y las bases lo prohíben. Datos de demo ficticios.
- `_laboratorio/` es local y no se sube.

## Estilo

- Español en código, comentarios, commits y textos de la interfaz.
- Respuestas al equipo: cortas, directas y visuales (tablas, listas). Sin rodeos.

---
project: vigila2
status: planned
scope: team, modules, branches, validation, release
flow: feature/<module> -> develop -> main
modules: [site-monitoring, inventory, planning, document-processing, case-management]
related: [AGENTS.md, REMATCH.md]
verified_at: 2026-12-19
---

# PLANNING · Equipo, ramas y validación de Vigila2

**Objetivo:** cada integrante trabaja en la rama de su módulo. Ningún cambio llega a `main` (producción) sin pasar antes por `develop` (integración) y por las validaciones de las dos puertas: `feature/*` → `develop` y `develop` → `main`.

Este documento describe el destino. La sección §9 indica qué existe hoy y qué falta poner en marcha.

## 1. Instrucciones para quien use este documento

1. Busca tu módulo y tu rama en §2 y §3. Trabaja solo en las rutas de tu módulo (§6).
2. Abre los PR de tu rama `feature/<module>` hacia `develop`, nunca directo a `main`.
3. Antes de pedir revisión, corre localmente las validaciones de tu módulo (§6) y la lista de §5.1.
4. La promoción `develop` → `main` la hace el equipo con la puerta de §5.2. No se salta ningún control, ni por apuro.
5. Si el contrato (`_shared/contrato.ts`, migraciones o `seed.sql`) cambia, aplica la regla de §4.4.

## 2. Equipo y módulos

### 2.1. Evolución de los núcleos originales

En `AGENTS.md` había siete agentes y un orquestador repartidos entre cinco personas. `REMATCH.md` los agrupa en cinco módulos.

| Núcleo original | Dueño original | Módulo de destino | Cambio |
|---|---|---|---|
| Vigía (mapas y cámara) | Exequiel | M1 `site-monitoring` | Se mantiene |
| Web | Exequiel | Repartida por módulo | Cada módulo es dueño de sus pantallas |
| Informe | Exequiel | M5 `case-management` (`reporting`) | Se integra |
| Bodega | Cristofer | M2 `inventory` | Se mantiene |
| Restricciones | Mauricio | M3 `planning` | Se amplía |
| Escaneo | Mauricio | M4 `document-processing` | Se independiza |
| Aviso | Matías | M5 `case-management` (`field-reports`) | Se integra |
| WhatsApp | Matías | Integración usada por M5 | Pasa a canal |
| Orquestador | Todos | M5 `case-management` | Se centraliza |
| Presentación y demo | Diego | Transversal | Se mantiene |

### 2.2. Un integrante por módulo

| ID | Módulo | Rama | Principal | Apoyo | Continuidad |
|---|---|---|---|---|---|
| M1 | `site-monitoring` | `feature/site-monitoring` | Exequiel | Diego | Original |
| M2 | `inventory` | `feature/inventory` | Cristofer | Mauricio | Original |
| M3 | `planning` | `feature/planning` | Mauricio | Cristofer | Original |
| M4 | `document-processing` | `feature/document-processing` | Diego | Mauricio | **Propuesta:** se transfiere desde Mauricio |
| M5 | `case-management` | `feature/case-management` | Matías | Exequiel | Ampliado con Informe y Orquestador |

**Pendiente de confirmar con el equipo:** la asignación de M4 a Diego. Hasta confirmarla, `AGENTS.md` mantiene a Mauricio como dueño del agente Escaneo y a Exequiel del escáner web. El **apoyo** revisa los PR del módulo y lo cubre si el principal no está.

### 2.3. Responsabilidades compartidas

| Elemento | Coordina |
|---|---|
| Arquitectura y `REMATCH.md` | Mauricio |
| Diseño visual y componentes comunes de la web | Exequiel |
| Modelo de datos y consistencia de cifras | Cristofer |
| Documentación, presentación, guion y demo | Diego |
| Contrato de misiones, eventos y canales | Matías |
| Integración en `develop` y pruebas finales | Todos |

### 2.4. Qué entrega cada módulo

| ID | Entregable principal | P0 (imprescindible) | P1 (importante) | P2 (futuro) |
|---|---|---|---|---|
| M1 | Mapa que detecta y muestra lo que pasa en terreno | Mapas 2D/3D y cámaras | Detección de salidas y pregunta automática | Gemelo digital avanzado |
| M2 | Qué material falta, cuánto y para cuándo | Stock neto y faltantes | Recepciones, conciliación y pedidos en borrador | Predicción de consumo |
| M3 | Interrupciones anticipadas en el programa | Gantt y restricciones | Holguras, alertas y reunión semanal | Simulación de escenarios |
| M4 | Documentos de obra convertidos en datos | Escaneo de guías | QR y validación | Lectura avanzada de planos |
| M5 | Una sola propuesta clara y la firma de una persona | Orquestación y firma | WhatsApp, avisos e informes | Automatización avanzada |

Las funciones, fuentes, actores y límites de cada módulo están en `AGENTS.md` (sección «Módulos del REMATCH»). No se repiten aquí.

## 3. Estructura de ramas

```text
main                              producción · solo recibe develop o hotfix/*
└── develop                       integración · solo recibe feature/*, task/* y sincronizaciones
    ├── feature/site-monitoring       Exequiel
    ├── feature/inventory             Cristofer
    ├── feature/planning              Mauricio
    ├── feature/document-processing   Diego (propuesta)
    └── feature/case-management       Matías
```

| Rama | Vida | Nace de | Se fusiona en | Quién escribe |
|---|---|---|---|---|
| `main` | Permanente | — | — | Nadie directo: solo PR |
| `develop` | Permanente | `main` | `main` (PR de release) | Nadie directo: solo PR |
| `feature/<module>` | Permanente durante el proyecto | `develop` | `develop` | El dueño del módulo (y su apoyo) |
| `task/<module>-<topic>` | Corta, opcional | `feature/<module>` | `feature/<module>` | Dueño o apoyo |
| `hotfix/<topic>` | Corta | `main` | `main` y luego `develop` | Cualquiera, con revisión |
| `chore/<topic>` | Corta | `develop` | `develop` | Cambios transversales (contrato, CI, `REMATCH`) |

**Nombres:** en inglés y `kebab-case`. No crear `feature/inventory/<algo>`: Git no permite una rama `feature/inventory` y otra `feature/inventory/<algo>` al mismo tiempo. Para tareas cortas usar `task/inventory-<topic>`.

Las ramas antiguas `agente/*` e `idea/*` dejan de usarse. Lo pendiente en ellas se lleva a la rama `feature/*` del módulo que corresponda.

## 4. Flujo de trabajo

```mermaid
flowchart BT
    F1["feature/site-monitoring<br/>Exequiel"]
    F2["feature/inventory<br/>Cristofer"]
    F3["feature/planning<br/>Mauricio"]
    F4["feature/document-processing<br/>Diego"]
    F5["feature/case-management<br/>Matías"]
    G1{"Puerta 1<br/>CI del módulo + revisión"}
    DEV["develop<br/>integración"]
    G2{"Puerta 2<br/>suite completa + demo + 2 firmas"}
    MAIN["main<br/>producción"]
    HF["hotfix/*"]

    F1 & F2 & F3 & F4 & F5 --> G1
    G1 -->|PR aprobado| DEV
    DEV --> G2
    G2 -->|PR de release| MAIN
    MAIN -.->|urgencia| HF
    HF -.->|PR| MAIN
    MAIN -.->|back-merge| DEV
```

### 4.1. Día a día en la rama del módulo

```bash
git fetch origin
git switch feature/inventory
git merge origin/develop          # sincronizar antes de empezar y antes de abrir el PR
# ...trabajo, commits pequeños...
git push origin feature/inventory
gh pr create --base develop --head feature/inventory --title "inventory: <qué cambia>"
```

- Sincroniza con `merge`, no con `rebase`: las reglas del repositorio prohíben `git push --force`.
- Integra seguido: al menos un PR a `develop` por bloque de trabajo terminado y probado. Una rama que diverge un día entero produce conflictos en la demo.
- Después de cada fusión en `develop`, los demás dueños hacen `git merge origin/develop` en su rama.

### 4.2. Promoción a producción (release)

1. Se congela `develop`: no entran PR nuevos mientras corre la puerta 2.
2. Se abre el PR `develop` → `main` con el título `release: <fecha> · <resumen>` y la plantilla de §5.2.
3. Pasa la puerta 2 completa. Si algo falla, el arreglo entra a `develop` por la rama del módulo y se repite la puerta.
4. Se fusiona con **merge commit** y se etiqueta `vYYYY.MM.DD-N`.
5. Se despliega (§7) y se corre la prueba de humo sobre producción.

### 4.3. Arreglo urgente en producción (hotfix)

`hotfix/<topic>` nace de `main`, pasa la puerta 2 en su versión reducida (checks completos, una sola firma) y se fusiona en `main`. Inmediatamente se abre el PR `main` → `develop` para que `develop` no pierda el arreglo.

### 4.4. Cambios de contrato

`supabase/functions/_shared/contrato.ts`, `supabase/migrations/*` y `supabase/seed.sql` afectan a los cinco módulos.

- Van en una rama `chore/contract-<topic>` desde `develop`, en un PR propio, nunca mezclados con lógica de un módulo.
- Requieren la aprobación de los dueños de los módulos afectados (CODEOWNERS, §8).
- La CI corre la suite completa de los cinco módulos, no solo la del módulo que lo pidió.
- La ejecución del `REMATCH.md` (cambio en bloque) sigue este mismo camino: primero se fusionan y congelan las cinco ramas `feature/*` en `develop`, luego entra `chore/rematch`, y después cada dueño sincroniza su rama.

### 4.5. Estrategia de fusión

| PR | Estrategia | Motivo |
|---|---|---|
| `task/*` → `feature/*` | Squash | Historia limpia dentro del módulo |
| `feature/*` → `develop` | Merge commit | La rama sigue viva; un squash repetido provoca conflictos al volver a fusionar |
| `develop` → `main` | Merge commit | `main` y `develop` quedan con la misma historia |
| `hotfix/*` → `main` | Merge commit | Se puede llevar tal cual a `develop` |

## 5. Validaciones

### 5.1. Puerta 1 · `feature/*` → `develop`

Workflow previsto: `.github/workflows/ci.yml`, en `push` a `feature/**` y en `pull_request` hacia `develop`. Corre solo los trabajos del módulo cuyas rutas cambiaron (§6), más los controles comunes.

| Control | Comando o regla | Bloquea |
|---|---|---|
| Rama de origen válida | El PR a `develop` solo acepta `feature/*`, `chore/*`, `task/*` o `main` (back-merge) | Sí |
| Tipos del módulo | `npx -y deno@2 check supabase/functions/<function>/index.ts` | Sí |
| Pruebas del módulo | `npx -y deno@2 test --allow-env --allow-read --allow-net --allow-sys <rutas del módulo>` | Sí |
| Web | `npm ci && npm run build` en `apps/web`, si cambió `apps/web/**` | Sí |
| Pruebas web del módulo | Las de §6 que correspondan (Node 24) | Sí |
| Contrato | Si cambió `_shared/`, `migrations/` o `seed.sql`: suite completa de §5.2 sin la base | Sí |
| Secretos | `gitleaks` sobre el diff; ningún `.env`, clave, token ni número de teléfono | Sí |
| Alcance | Un PR de `feature/<module>` que toca rutas de otro módulo pide la revisión de ese dueño (CODEOWNERS) | Sí, hasta aprobar |
| Revisión humana | 1 aprobación: el apoyo del módulo (§2.2) | Sí |

**Lista del autor antes de pedir revisión:** corrí las validaciones de mi módulo · probé el caso de la demo de mi módulo · no hay datos personales reales · los textos para la persona siguen en español · si cambié un contrato, avisé al equipo.

### 5.2. Puerta 2 · `develop` → `main`

Workflow previsto: `.github/workflows/release-gate.yml`, en `pull_request` hacia `main`. Corre todo, sin filtrar por rutas.

| Control | Detalle | Bloquea |
|---|---|---|
| Origen | Solo `develop` o `hotfix/*` pueden abrir un PR a `main` | Sí |
| `develop` al día | `main` debe ser ancestro de `develop` (`git merge-base --is-ancestor origin/main HEAD`) | Sí |
| Tipos de todas las funciones | `npx -y deno@2 check supabase/functions/*/index.ts` | Sí |
| Todas las pruebas Deno | `npx -y deno@2 test --allow-env --allow-read --allow-net --allow-sys supabase/functions/` | Sí |
| Web completa | `npm ci && npm run build` en `apps/web` | Sí |
| Pruebas web | Entorno ficticio, enlace de cámaras y modelo 3D (§6) | Sí |
| Contrato de resultados | Cada agente responde la misión demo y `Resultado.parse` la acepta (prueba por agregar, §9) | Sí |
| Base de datos limpia | `npx supabase start` + `npx supabase db reset`: migraciones y seed cargan; `anon` no puede escribir | Sí |
| Prueba de humo de la demo | Funciones servidas localmente, sin `ANTHROPIC_API_KEY` ni Kapso; misión `demo-1` de `faltante_previsto` responde **faltan 20** (130 − 30 = 100 contra 120) | Sí |
| Flujo de firma | Una pregunta no crea una aprobación; una propuesta con firma sí; la liberación lee la decisión desde `aprobaciones` | Sí |
| Secretos | `gitleaks` sobre todo el árbol | Sí |
| Demo guiada | Diego (dueño de la demo) recorre las vistas `?vista=2d`, `3d`, `dash`, `nucleos`, `arq` y `mirador` y el modo `?emisor` | Sí |
| Revisión humana | 2 aprobaciones, de dueños de módulos distintos | Sí |

**Plantilla del PR de release:**

```markdown
## Release <fecha>
- Módulos incluidos: M1 · M2 · M3 · M4 · M5
- PR fusionados en develop desde el último release: #…
- Cambios de contrato o migraciones: sí / no (cuáles)
- Estado por caso de la demo: live / demo / pending
- Riesgos conocidos y cómo revertir:
- [ ] Puerta 2 en verde
- [ ] Demo guiada recorrida
```

### 5.3. Después de llegar a `main`

| Paso | Detalle |
|---|---|
| Etiqueta | `vYYYY.MM.DD-N` sobre el merge commit |
| Despliegue | §7, por la persona autorizada |
| Humo en producción | Misión demo, consulta de informe y apertura de la web publicada. Sin envíos reales por WhatsApp salvo prueba acordada |
| Reversión | Volver a desplegar la etiqueta anterior. Si hubo migración, aplicar el plan de reversión de `REMATCH.md` §8 |

## 6. Rutas, módulos y pruebas

Rutas **vigentes** (antes de ejecutar `REMATCH.md`). Al ejecutarlo, los filtros de la CI se cambian a las rutas de destino en el mismo PR `chore/rematch`.

| Módulo | Rutas vigentes | Ruta de destino (`REMATCH.md`) | Validación local |
|---|---|---|---|
| M1 | `supabase/functions/vigia/` · `apps/web/src/{App.tsx,Mapa.tsx,datos.ts}` · `apps/web/src/{libera,mirador,camara,red}/` · `apps/web/plugins/` · `apps/web/public/{planos,modelos}/` · `apps/web/scripts/{dxf-a-svg.mjs,exportar-yolo-obra.py,mirador-los-aromos,entorno-ficticio,pruebas-mirador,probar-enlace.mjs}` | `modules/site-monitoring/` | `deno check` de `vigia` · `npm run build` · `node --test apps/web/scripts/entorno-ficticio/entornoFicticio.test.mjs` · `node apps/web/scripts/probar-enlace.mjs` · `node apps/web/scripts/pruebas-mirador/modelo.mjs` |
| M2 | `supabase/functions/bodega/` | `modules/inventory/` | `deno check` + `deno test supabase/functions/bodega/` |
| M3 | `supabase/functions/restricciones/` | `modules/planning/` | `deno check` + `deno test supabase/functions/restricciones/` (incluye la simulación) |
| M4 | `supabase/functions/escaneo/` · `apps/web/src/escaner/` | `modules/document-processing/` | `deno check` de `escaneo` · `npm run build` |
| M5 | `supabase/functions/{orquestador,aviso,informe,whatsapp}/` · `apps/web/src/{dashboard,voz}/` · `scripts/conectar-kapso.mjs` | `modules/case-management/` + `integrations/whatsapp/` | `deno check` de las cuatro funciones · `deno test supabase/functions/orquestador/` |
| Contrato | `supabase/functions/_shared/` · `supabase/migrations/` · `supabase/seed.sql` | `_shared/contracts/` · `_shared/infrastructure/` | Suite completa |
| Web común | `apps/web/src/{main.tsx,Raiz.tsx,estilos.css,nucleos,arquitectura}/` · `apps/web/{package.json,vite.config.ts,tsconfig.json,index.html,public/sw.js}` | `apps/web/src/app/` · `shared/` | `npm run build` · revisión de Exequiel |
| Documentación | `ideas/` · `AGENTS.md` · `REMATCH.md` · `PLANNING.md` | `ideas/` | Enlaces válidos · revisión de Diego |

`apps/web/scripts/pruebas-mirador/visor.mjs` usa una ruta fija de Edge en Windows. No entra a la CI hasta parametrizarla (`REMATCH.md` §9).

## 7. Entornos y despliegue

| Entorno | Rama | Base y funciones | Web | Secretos |
|---|---|---|---|---|
| Local | `feature/*` | `npx supabase start` + `functions serve` | `npm run dev` | `.env` local, nunca en Git |
| CI | PR a `develop` y a `main` | Supabase local en el runner | `npm run build` | Ninguno real: modo demo sin `ANTHROPIC_API_KEY` ni Kapso |
| Integración (opcional) | `develop` | Proyecto Supabase de pruebas | Vista previa | Secretos de pruebas |
| Producción | `main` | Proyecto Supabase de la obra | Web publicada | `npx supabase secrets set`, solo la persona autorizada |

Hoy el despliegue es manual. Automatizarlo desde `main` (`supabase functions deploy`, migraciones y web) es un paso posterior que requiere los secretos en el repositorio y la aprobación del equipo.

## 8. Protección de ramas (GitHub)

Configurar como **rulesets** del repositorio. Requiere permiso de administrador.

| Regla | `main` | `develop` | `feature/*` |
|---|---|---|---|
| Solo por PR | Sí | Sí | No (el dueño hace push) |
| Checks obligatorios | `release-gate` completo | `ci` del módulo + comunes | `ci` informativo |
| Aprobaciones | 2 | 1 | — |
| CODEOWNERS obligatorio | Sí | Sí | — |
| Descartar aprobaciones si llegan commits nuevos | Sí | Sí | — |
| Rama al día antes de fusionar | Sí | Sí | — |
| Bloquear `force push` | Sí | Sí | Sí |
| Bloquear borrado | Sí | Sí | Sí |
| Fusión permitida | Merge commit | Merge commit | — |

**`.github/CODEOWNERS` previsto** (los usuarios de GitHub los completa el equipo; no se escriben correos ni teléfonos):

```text
supabase/functions/vigia/        @<github-exequiel>
apps/web/                        @<github-exequiel>
supabase/functions/bodega/       @<github-cristofer>
supabase/functions/restricciones/ @<github-mauricio>
supabase/functions/escaneo/      @<github-diego> @<github-mauricio>
apps/web/src/escaner/            @<github-diego> @<github-exequiel>
supabase/functions/orquestador/  @<github-matias>
supabase/functions/aviso/        @<github-matias>
supabase/functions/informe/      @<github-matias> @<github-exequiel>
supabase/functions/whatsapp/     @<github-matias>
scripts/conectar-kapso.mjs       @<github-matias>
supabase/functions/_shared/      @<github-exequiel> @<github-cristofer> @<github-mauricio> @<github-diego> @<github-matias>
supabase/migrations/             @<github-exequiel> @<github-cristofer> @<github-mauricio> @<github-diego> @<github-matias>
supabase/seed.sql                @<github-exequiel> @<github-cristofer> @<github-mauricio> @<github-diego> @<github-matias>
.github/                         @<github-mauricio> @<github-matias>
ideas/                           @<github-diego>
```

La rama predeterminada sigue siendo `main` para que el repositorio público muestre la versión de producción. El control de origen de la puerta 2 rechaza un PR abierto por error contra `main`.

## 9. Puesta en marcha

### 9.1. Estado comprobado (19-dic-2026)

| Elemento | Estado |
|---|---|
| `main` | Existe · rama predeterminada |
| `develop` | Existe · 16 commits detrás de `main` y 2 adelante (retiro de `.pi`, ya hecho también en `main`) |
| Ramas `feature/*` | No existen |
| Protección de `main` y `develop` | Desactivada · sin rulesets |
| GitHub Actions | Sin workflows |
| CODEOWNERS y plantillas de PR | No existen |
| Pruebas existentes | `_shared/llm_test.ts` · `orquestador/grafo_test.ts` · `bodega/pruebas/*_test.ts` (6) · `restricciones/restricciones_test.ts` · `restricciones/simulacion/simulacion_test.ts` · `apps/web/scripts/entorno-ficticio/entornoFicticio.test.mjs` · scripts `probar-enlace.mjs` y `pruebas-mirador/modelo.mjs` |
| Pruebas que faltan | Contrato de resultados por agente · humo de la demo · `whatsapp` · `informe` · `orquestador/index.ts` · stubs de `vigia`, `aviso`, `escaneo` |

### 9.2. Pasos

| ID | Depende de | Paso | Responsable | Listo cuando |
|---|---|---|---|---|
| B01 | — | Confirmar con el equipo la asignación de M4 y los usuarios de GitHub para CODEOWNERS | Todos | Tabla §2.2 confirmada |
| B02 | — | Sincronizar `develop` con `main` (PR `main` → `develop`) | Mauricio | `main` es ancestro de `develop` |
| B03 | B02 | Crear las cinco ramas `feature/<module>` desde `develop` | Mauricio | Cinco ramas en el remoto |
| B04 | B02 | Agregar `ci.yml`, `release-gate.yml`, `CODEOWNERS` y plantillas de PR por `chore/ci` → `develop` | Mauricio · Matías | Los workflows corren en un PR de prueba |
| B05 | B04 | Agregar la prueba de contrato de resultados y el script de humo de la demo | Cada dueño su agente · Cristofer coordina cifras | Ambos corren en la puerta 2 |
| B06 | B01, B04 | Configurar rulesets de §8 | Administrador del repositorio | Un push directo a `main` o `develop` es rechazado |
| B07 | B03 | Llevar lo pendiente de ramas `agente/*` e `idea/*` a su `feature/*` y archivarlas | Cada dueño | Sin trabajo vivo fuera del flujo |
| B08 | B04–B06 | Primer release `develop` → `main` con la puerta 2 completa | Todos · Diego guía la demo | Etiqueta `v2026.12.20-1` |
| B09 | B08 | Actualizar `AGENTS.md` y este documento a `status: active` | Mauricio | Sin reglas de Git contradictorias |

### 9.3. Calendario hasta la entrega (propuesta)

Entrega: domingo 20-dic-2026 antes de las 14:00.

| Momento | Acción |
|---|---|
| Sábado 19-dic, noche | B01–B04: ramas, CI y sincronización |
| Domingo 20-dic, mañana | Integración continua en `develop`; un release intermedio si la puerta 2 está en verde |
| Domingo 20-dic, 12:00 | **Congelamiento:** último release `develop` → `main` |
| 12:00–14:00 | Solo `hotfix/*` con puerta 2. Ensayo de la demo sobre `main` |

## 10. Límites que la CI no reemplaza

- Comprar, liberar faenas, cambiar el stock oficial o reasignar cuadrillas lo firma una persona. Ninguna prueba en verde autoriza eso.
- La CI corre siempre en modo demo: sin claves reales, sin envíos por WhatsApp y con datos ficticios.
- El repositorio es público: nunca `.env`, claves, tokens, teléfonos ni datos personales reales, tampoco en logs de la CI.
- Una respuesta fija de demo no demuestra que un flujo funcione en producción. El PR de release marca cada caso como `live`, `demo` o `pending`.

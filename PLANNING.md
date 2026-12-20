---
project: vigila2
status: planned
scope: team, modules, branches, validation, release, module removal
flow: feature/<module> | chore/* | hotfix/* -> main (PR)
modules: [inventory, planning, case-management]
removed_modules: [site-monitoring, document-processing]
related: [AGENTS.md, REMATCH.md]
verified_at: 2026-12-20
---

# PLANNING · Equipo, módulos y validación de Vigila2

**Objetivo:** Vigila2 se queda con **tres módulos de negocio**: `inventory`, `planning` y `case-management`. `site-monitoring` y `document-processing` se eliminan (§3). Cada integrante trabaja en la rama de su módulo y ningún cambio llega a `main` sin pasar las validaciones (§6).

Este documento describe el destino. §10 indica qué existe hoy y qué falta.

## 1. Instrucciones para quien use este documento

1. Busca tu módulo y tu rama en §2 y §4. Trabaja solo en las rutas de tu módulo (§7).
2. No agregues código nuevo a `site-monitoring` ni a `document-processing`: están en retiro (§3).
3. Antes de pedir revisión, corre las validaciones de tu módulo (§7) y la lista de §6.1.
4. Si cambia el contrato (`_shared/contracts/`, migraciones o `seed.sql`), aplica §5.4.

## 2. Equipo y módulos

### 2.1. De cinco a tres módulos

| ID | Módulo | Destino | Motivo |
|---|---|---|---|
| M1 | `site-monitoring` | **Se elimina.** Los mapas 2D/3D pasan a `apps/web/src/app/` como pantalla común, sin agente | Cámaras y YOLO no entran en el alcance de la entrega |
| M2 | `inventory` | **Se mantiene** | Núcleo del caso de la demo (faltan 20) |
| M3 | `planning` | **Se mantiene** | Restricciones, holguras y programa |
| M4 | `document-processing` | **Se elimina** (agente, función y escáner web) | Fuera de alcance; las recepciones se registran en `inventory` |
| M5 | `case-management` | **Se mantiene** con `field-reports`, `reporting` y `whatsapp` | Orquestación y firma humana |

Se conservan los IDs M2, M3 y M5 para no romper referencias en `ideas/`.

### 2.2. Dueños

| ID | Módulo | Rama | Principal | Apoyo |
|---|---|---|---|---|
| M2 | `inventory` | `feature/inventory` | Cristofer | Diego |
| M3 | `planning` | `feature/planning` | Mauricio | Cristofer |
| M5 | `case-management` | `feature/case-management` | Matías | Exequiel |

| Ruta de transporte | Módulo | Dueño |
|---|---|---|
| `supabase/functions/inventory` | M2 | Cristofer |
| `supabase/functions/planning` | M3 | Mauricio |
| `supabase/functions/case-management` | M5 | Matías |
| `supabase/functions/field-reports` | M5 (avisos) | Matías |
| `supabase/functions/whatsapp` | M5 (canal) | Matías |
| `supabase/functions/reporting` | M5 (informes) | Exequiel |

El **apoyo** revisa los PR del módulo y lo cubre si el principal no está.

### 2.3. Responsabilidades compartidas

| Elemento | Coordina |
|---|---|
| Arquitectura, `REMATCH.md` y retiro de módulos (§3) | Mauricio |
| Web común: `app/` (mapas 2D/3D, dashboard), diseño visual, `reporting` | Exequiel |
| Modelo de datos y consistencia de cifras | Cristofer |
| Documentación, presentación, guion y demo | Diego |
| Contrato de misiones, eventos y canales (WhatsApp, voz) | Matías |
| Integración y pruebas finales | Todos |

### 2.4. Qué entrega cada módulo

| ID | Entregable principal | P0 (imprescindible) | P1 (importante) | P2 (futuro) |
|---|---|---|---|---|
| M2 | Qué material falta, cuánto y para cuándo | Stock neto y faltantes | Recepciones, conciliación y pedidos en borrador | Predicción de consumo |
| M3 | Interrupciones anticipadas en el programa | Gantt y restricciones | Holguras, alertas y reunión semanal | Simulación de escenarios |
| M5 | Una sola propuesta clara y la firma de una persona | Orquestación, preguntas y firma | WhatsApp, avisos e informes | Automatización avanzada |
| Web | Mapa de obra y dashboard que muestran lo anterior | Mapa 2D, dashboard | Mapa 3D sin cámaras | — |

## 3. Retiro de `site-monitoring` y `document-processing`

### 3.1. Qué se borra, qué se mueve y qué se ajusta

| Acción | Ruta | Detalle |
|---|---|---|
| Borrar | `supabase/functions/site-monitoring/` · `supabase/functions/document-processing/` | Rutas de transporte |
| Borrar | `supabase/functions/_shared/modules/site-monitoring/` · `.../document-processing/` | Reglas de negocio |
| Borrar | `apps/web/src/modules/document-processing/` | Escáner de guías (`?scanner=1`) |
| Borrar | `apps/web/src/modules/site-monitoring/{api,cameras,hooks}/` | Cliente del agente, YOLO, observación |
| Borrar | `apps/web/src/integrations/camera-network/` · `apps/web/plugins/{camera-link,camera-network}.ts` | Red de cámaras y modo `?sender` |
| Borrar | `apps/web/scripts/{copy-ort.ts,export-site-detector.py}` · `apps/web/public/models/` | Modelos ONNX/YOLO |
| Borrar | `apps/web/tests/camera-link.ts` | Prueba del enlace de cámaras |
| Mover | `apps/web/src/modules/site-monitoring/{SiteMap.tsx,map-3d/,types.ts,index.ts}` → `apps/web/src/app/site-map/` | Mapas como pantalla común; el 3D pierde cámaras y escáner |
| Ajustar | `apps/web/src/app/{Root,SiteView,Dashboard}.tsx` · `src/main.tsx` | Importar desde `app/site-map`; quitar `IndicadorCamara` |
| Ajustar | `apps/web/tests/site-environment.test.ts` | Nueva ruta de `site-environment.ts` |
| Ajustar | `apps/web/package.json` · `vite.config.ts` | Quitar `onnxruntime-web`, `qrcode` y plugins de cámara si nadie más los usa |
| Ajustar | `apps/web/src/shared/site-data.ts` | Bitácora: `agente: "site-monitoring"` → `case-management` |
| Ajustar | `_shared/contracts/mission.ts` | Quitar los dos agentes del enum y del mapa de rutas (§5.4) |
| Ajustar | `_shared/contracts/mission.ts` · `orchestration/router.ts` · `inventory/application/resolve.ts` · `planning/constraints.ts` | **Hecho:** fuera los eventos que solo emitían la cámara y el escáner (`stockpile_photo`, `outbound_movement_detected`, `qr_read`, `document_scanned`) |
| Ajustar | `apps/web/src/demo/scenarios/libera.ts` · `shared/site-data.ts` | **Hecho:** la historia usa el conteo de Bodega en vez de cámara; sin Vigía ni Escaneo en la red del agente |
| Ajustar | `.../orchestration/graph_test.ts` | «Una pregunta no abre aprobación» con una pregunta de `inventory` o `case-management` |
| Ajustar | `AGENTS.md` · `REMATCH.md` · `.skills/` · `.agents/roles/` · `ideas/` | Tres módulos, seis rutas, sin `?sender` ni `?scanner` |

Migraciones y `seed.sql` no nombran a los agentes retirados: no requieren cambio.

### 3.2. Reglas del retiro

- Un solo PR `chore/remove-site-monitoring-document-processing` → `main`, sin lógica nueva de ningún módulo.
- **Antes** de abrirlo se fusionan los trabajos en curso que tocan esas carpetas (ya hecho: `refactor/raleway-daisyui`, `feat/web-lucide-icons` y `restricts` están en `main`). Si no, el retiro pisa esos cambios.
- Aprueban Mauricio (arquitectura) y Exequiel (web común); Matías revisa el contrato.
- Listo cuando: `rg "site-monitoring|document-processing"` solo aparece en `ideas/` como historia, y las validaciones de la puerta 2 (§6.2) pasan, a mano mientras no exista la CI (B05).

## 4. Estructura de ramas

No hay rama de integración: todo llega a `main` por PR.

```text
main                              producción · recibe PR de feature/*, chore/* y hotfix/*
├── feature/inventory             Cristofer
├── feature/planning              Mauricio
├── feature/case-management       Matías
├── chore/<topic>                 web común, contrato, CI, retiro, docs
└── hotfix/<topic>                urgencias
```

| Rama | Vida | Nace de | Se fusiona en | Quién escribe |
|---|---|---|---|---|
| `main` | Permanente | — | — | Nadie directo: solo PR |
| `feature/<module>` | Durante el proyecto | `main` | `main` | Dueño y apoyo |
| `task/<module>-<topic>` | Corta, opcional | `feature/<module>` | `feature/<module>` | Dueño o apoyo |
| `chore/<topic>` | Corta | `main` | `main` | Web común, contrato, CI, retiro (§3), docs |
| `hotfix/<topic>` | Corta | `main` | `main` | Cualquiera, con revisión |

**Nombres:** inglés y `kebab-case`. No crear `feature/inventory/<algo>` (Git no admite ambas a la vez): usar `task/inventory-<topic>`. Las ramas `feature/site-monitoring` y `feature/document-processing` no se crean.

## 5. Flujo de trabajo

```mermaid
flowchart BT
    F2["feature/inventory<br/>Cristofer"]
    F3["feature/planning<br/>Mauricio"]
    F5["feature/case-management<br/>Matías"]
    C["chore/*<br/>web común · contrato · retiro"]
    HF["hotfix/*"]
    G1{"Puerta 1<br/>CI + revisión"}
    MAIN["main<br/>producción"]
    G2{"Puerta 2<br/>suite completa + demo + 2 firmas"}
    TAG["Etiqueta vYYYY.MM.DD-N"]

    F2 & F3 & F5 & C & HF --> G1
    G1 -->|PR aprobado| MAIN
    MAIN --> G2
    G2 -->|release| TAG
```

### 5.1. Día a día

```bash
git fetch origin
git switch feature/inventory
git merge origin/main             # antes de empezar y antes de abrir el PR
# ...commits pequeños (Conventional Commits en inglés)...
git push origin feature/inventory
gh pr create --base main --head feature/inventory --title "feat(inventory): <what changes>"
```

- Sincroniza con `merge`, no con `rebase`: `git push --force` está prohibido.
- Un PR a `main` por bloque terminado y probado. Tras cada fusión, los demás hacen `git merge origin/main`.

### 5.2. Release

1. Se avisa en el equipo y nadie fusiona en `main` mientras corre la puerta 2.
2. Se corre la puerta 2 (§6.2) sobre el último commit de `main` y se llena la plantilla de §6.2 en las notas del release.
3. Si algo falla, el arreglo entra a `main` por PR (puerta 1) y se repite la puerta 2.
4. Etiqueta `vYYYY.MM.DD-N` sobre ese commit. Despliegue (§8) y humo en producción.

### 5.3. Hotfix

`hotfix/<topic>` nace de `main`, pasa la puerta 1 con la suite completa y se fusiona en `main`. Si va a producción de inmediato, se etiqueta con la puerta 2 reducida (checks completos, una firma).

### 5.4. Cambios de contrato

`supabase/functions/_shared/contracts/`, `supabase/migrations/*` y `supabase/seed.sql` afectan a los tres módulos.

- Rama `chore/contract-<topic>` desde `main`, PR propio, sin lógica de módulo. El retiro (§3) es la única excepción: cambia `mission.ts` dentro de su propio PR.
- Aprueban los dueños afectados (CODEOWNERS, §9). La CI corre la suite completa.

### 5.5. Estrategia de fusión

| PR | Estrategia |
|---|---|
| `task/*` → `feature/*` | Squash |
| `feature/*`, `chore/*` y `hotfix/*` → `main` | Merge commit |

## 6. Validaciones

### 6.1. Puerta 1 · PR → `main`

Workflow previsto: `.github/workflows/ci.yml`, en `push` a `feature/**` y `pull_request` hacia `main`. Corre los trabajos de los módulos cuyas rutas cambiaron (§7) más los comunes. Mientras no exista (B05), el autor corre los mismos comandos a mano y pega el resultado en el PR.

| Control | Comando o regla | Bloquea |
|---|---|---|
| Rama de origen | Solo `feature/*`, `chore/*` o `hotfix/*` | Sí |
| Rama al día | `git merge-base --is-ancestor origin/main HEAD` | Sí |
| Tipos | `npx -y deno@2 check` de las rutas del módulo | Sí |
| Pruebas | `npx -y deno@2 test --allow-env --allow-read --allow-net --allow-sys <rutas del módulo>` | Sí |
| Web | `npm ci && npm run build` en `apps/web`, si cambió `apps/web/**` | Sí |
| Contrato | Si cambió `_shared/`, `migrations/` o `seed.sql`: suite completa sin base | Sí |
| Secretos | `gitleaks` sobre el diff | Sí |
| Alcance | Tocar rutas de otro módulo pide la revisión de su dueño | Sí, hasta aprobar |
| Revisión | 1 aprobación del apoyo (§2.2) | Sí |

**Lista del autor:** corrí las validaciones · probé el caso de la demo · sin datos personales reales · textos para la persona en español · avisé si cambié un contrato · no agregué código a módulos retirados.

### 6.2. Puerta 2 · Release sobre `main`

Workflow previsto: `.github/workflows/release-gate.yml`, manual (`workflow_dispatch`) sobre `main` antes de etiquetar. Corre todo.

| Control | Detalle | Bloquea |
|---|---|---|
| Origen | Último commit de `main` | Sí |
| Tipos | `npx -y deno@2 check` de las seis rutas (§7) | Sí |
| Pruebas Deno | `npx -y deno@2 test --allow-env --allow-read --allow-net --allow-sys supabase/functions/` | Sí |
| Web | `npm ci && npm run build` · `node --test apps/web/tests/site-environment.test.ts` · `node apps/web/tests/navigation.ts` | Sí |
| Contrato de resultados | `inventory`, `planning` y `case-management` responden la misión demo y `Result.parse` la acepta (prueba por agregar, §10) | Sí |
| Base limpia | `npx supabase start` + `db reset`: migraciones y seed cargan; `anon` no escribe | Sí |
| Humo de la demo | Sin `ANTHROPIC_API_KEY` ni Kapso: la misión de faltante responde **faltan 20** (130 − 30 = 100 contra 120) | Sí |
| Flujo de firma | Una pregunta no crea aprobación; una propuesta con firma sí; la liberación lee la decisión desde `approvals` | Sí |
| Sin módulos retirados | `rg "site-monitoring\|document-processing" supabase apps` vacío | Sí |
| Secretos | `gitleaks` sobre todo el árbol | Sí |
| Demo guiada | Diego recorre `?view=2d`, `?view=3d` y `?view=dashboard` | Sí |
| Firmas | Visto bueno de 2 dueños distintos en las notas del release | Sí |

**Plantilla de las notas del release:**

```markdown
## Release <fecha>
- Módulos: M2 inventory · M3 planning · M5 case-management
- PR fusionados en main desde el último release: #…
- Cambios de contrato o migraciones: sí / no (cuáles)
- Estado por caso de la demo: live / demo / pending
- Riesgos conocidos y cómo revertir:
- [ ] Puerta 2 en verde
- [ ] Demo guiada recorrida
```

### 6.3. Después de llegar a `main`

| Paso | Detalle |
|---|---|
| Etiqueta | `vYYYY.MM.DD-N` sobre el merge commit |
| Despliegue | §8, por la persona autorizada. Borrar del proyecto Supabase las funciones `site-monitoring` y `document-processing` ya desplegadas |
| Humo | Misión demo, consulta de informe y web publicada. Sin envíos reales por WhatsApp salvo prueba acordada |
| Reversión | Redesplegar la etiqueta anterior. Si hubo migración, plan de `REMATCH.md` §8 |

## 7. Rutas, módulos y pruebas

| Módulo | Rutas | Validación local |
|---|---|---|
| M2 `inventory` | `supabase/functions/inventory/` · `_shared/modules/inventory/` · `apps/web/src/modules/inventory/` | `deno check supabase/functions/inventory/index.ts` · `deno test supabase/functions/_shared/modules/inventory/` |
| M3 `planning` | `supabase/functions/planning/` · `_shared/modules/planning/` · `apps/web/src/modules/planning/` · `scripts/extract_schedule.ts` | `deno check supabase/functions/planning/index.ts` · `deno test supabase/functions/_shared/modules/planning/` |
| M5 `case-management` | `supabase/functions/{case-management,field-reports,reporting,whatsapp}/` · `_shared/modules/case-management/` · `apps/web/src/modules/case-management/` · `apps/web/src/integrations/{whatsapp,voice}/` · `scripts/connect-kapso.mts` | `deno check` de las cuatro rutas · `deno test supabase/functions/_shared/modules/case-management/` |
| Contrato | `_shared/contracts/` · `_shared/infrastructure/` · `supabase/migrations/` · `supabase/seed.sql` | Suite completa |
| Web común | `apps/web/src/{main.tsx,app/,shared/,demo/}` · `apps/web/{package.json,vite.config.ts,tsconfig.json,index.html,plugins/,public/}` · `apps/web/tests/` | `npm run build` · `node --test apps/web/tests/site-environment.test.ts` · `node apps/web/tests/navigation.ts` |
| Documentación | `ideas/` · `AGENTS.md` · `REMATCH.md` · `PLANNING.md` · `.skills/` · `.agents/` | Enlaces válidos · revisión de Diego |

Comando de tipos completo tras el retiro:

```bash
npx -y deno@2 check supabase/functions/inventory/index.ts supabase/functions/planning/index.ts supabase/functions/case-management/index.ts supabase/functions/field-reports/index.ts supabase/functions/reporting/index.ts supabase/functions/whatsapp/index.ts
```

## 8. Entornos y despliegue

| Entorno | Rama | Base y funciones | Web | Secretos |
|---|---|---|---|---|
| Local | `feature/*` | `npx supabase start` + `functions serve` | `npm run dev` | `.env` local, nunca en Git |
| CI | PR a `main` | Supabase local en el runner | `npm run build` | Ninguno real: modo demo |
| Producción | `main` | Proyecto Supabase de la obra | Web publicada | `npx supabase secrets set`, solo la persona autorizada |

El despliegue es manual. Automatizarlo desde `main` requiere secretos en el repositorio y aprobación del equipo.

## 9. Protección de ramas (GitHub)

Rulesets del repositorio (requiere administrador).

| Regla | `main` | `feature/*` |
|---|---|---|
| Solo por PR | Sí | No |
| Checks obligatorios | `ci` | `ci` informativo |
| Aprobaciones | 1 (2 si toca el contrato) | — |
| CODEOWNERS obligatorio | Sí | — |
| Descartar aprobaciones con commits nuevos | Sí | — |
| Rama al día antes de fusionar | Sí | — |
| Bloquear `force push` y borrado | Sí | Sí |
| Fusión permitida | Merge commit | — |

**`.github/CODEOWNERS` previsto** (usuarios de GitHub; sin correos ni teléfonos):

```text
apps/web/                                        @<github-exequiel>
supabase/functions/inventory/                    @<github-cristofer>
supabase/functions/_shared/modules/inventory/    @<github-cristofer>
apps/web/src/modules/inventory/                  @<github-cristofer>
supabase/functions/planning/                     @<github-mauricio>
supabase/functions/_shared/modules/planning/     @<github-mauricio>
apps/web/src/modules/planning/                   @<github-mauricio>
supabase/functions/case-management/              @<github-matias>
supabase/functions/_shared/modules/case-management/ @<github-matias>
apps/web/src/modules/case-management/            @<github-matias>
supabase/functions/field-reports/                @<github-matias>
supabase/functions/whatsapp/                     @<github-matias>
apps/web/src/integrations/                       @<github-matias> @<github-exequiel>
scripts/connect-kapso.mts                        @<github-matias>
supabase/functions/reporting/                    @<github-exequiel> @<github-matias>
supabase/functions/_shared/contracts/            @<github-cristofer> @<github-mauricio> @<github-matias>
supabase/functions/_shared/infrastructure/       @<github-cristofer> @<github-mauricio> @<github-matias>
supabase/migrations/                             @<github-cristofer> @<github-mauricio> @<github-matias>
supabase/seed.sql                                @<github-cristofer> @<github-mauricio> @<github-matias>
.github/                                         @<github-mauricio> @<github-matias>
ideas/                                           @<github-diego>
```

En CODEOWNERS gana la última regla que coincide: por eso `apps/web/` va primero y las rutas de módulo después.

## 10. Puesta en marcha

### 10.1. Estado comprobado (20-dic-2026)

| Elemento | Estado |
|---|---|
| `main` | Rama predeterminada · incluye Raleway + daisyUI (PR #58), iconos Lucide y la skill `ux-workflows` |
| `feature/*` | **No existen en el remoto.** Hoy todo llega a `main` por PR desde ramas de tarea. No se usa rama `develop` |
| GitHub Actions, CODEOWNERS, plantillas, rulesets | No existen |
| Módulos en el código | Tres: `inventory`, `planning`, `case-management`. M1 y M4 retirados por `chore/remove-site-monitoring-document-processing` (§3); mapas en `apps/web/src/app/site-map/` |
| Trabajo en curso que toca módulos retirados | Ninguno: `refactor/raleway-daisyui`, `feat/web-lucide-icons` y `restricts` ya están en `main` |
| Pruebas existentes | `_shared/infrastructure/model_test.ts` · `inventory/tests/*_test.ts` (6) + `application/reply_test.ts` · `planning/constraints_test.ts` · `planning/simulation/simulation_test.ts` · `case-management/orchestration/graph_test.ts` · `case-management/application/shortage-alerts_test.ts` · `apps/web/tests/{site-environment.test.ts,navigation.ts}` |
| Pruebas que faltan | Contrato de resultados por agente · humo de la demo · `whatsapp` · `reporting` · `field-reports` · `case-management/index.ts` |

### 10.2. Pasos

| ID | Depende de | Paso | Responsable | Listo cuando |
|---|---|---|---|---|
| B01 | — | Confirmar el retiro de M1 y M4, la reasignación (§2.2) y los usuarios de GitHub | Todos | Tablas §2 confirmadas |
| B02 | — | ~~Fusionar `refactor/raleway-daisyui`, `feat/web-lucide-icons` y `restricts` en `main`~~ **Hecho** | Exequiel · Mauricio | Sin trabajo vivo sobre módulos retirados |
| B03 | B01, B02 | ~~PR de retiro (§3) → `main`~~ **Hecho**: `rg` vacío, tipos, 57 pruebas Deno, build y navegación en verde | Mauricio · Exequiel (web) · Matías (contrato) | Comandos de §6.2 en verde (a mano) y `rg` vacío |
| B04 | B03 | Crear las tres ramas `feature/<module>` desde `main` | Mauricio | Tres ramas en el remoto |
| B05 | B04 | `ci.yml`, `release-gate.yml`, `CODEOWNERS` y plantillas por `chore/ci` | Mauricio · Matías | Workflows corren en un PR de prueba |
| B06 | B05 | Prueba de contrato de resultados y humo de la demo | Cada dueño su agente · Cristofer las cifras | Ambas en la puerta 2 |
| B07 | B01, B05 | Rulesets de §9 | Administrador | Push directo a `main` rechazado |
| B08 | B03 | ~~Actualizar `AGENTS.md`, `REMATCH.md`, `.skills/`, `.agents/` e `ideas/` a tres módulos~~ **Hecho** (`ideas/` queda como historia, con aviso en `ideas/index.md`) | Diego · Mauricio | Sin referencias vigentes a M1 ni M4 |
| B09 | B03–B07 | Release sobre `main` con puerta 2 completa | Todos · Diego guía la demo | Etiqueta `v2026.12.20-1` |
| B10 | B09 | Pasar este documento a `status: active` | Mauricio | Sin reglas de Git contradictorias |

### 10.3. Calendario hasta la entrega

Entrega: domingo 20-dic-2026 antes de las 14:00.

| Momento | Acción |
|---|---|
| Domingo, primera hora | B01–B03: confirmar, fusionar trabajo en curso, retirar módulos |
| Domingo, mañana | B04–B08 e integración continua; release intermedio si la puerta 2 está en verde |
| Domingo, 12:00 | **Congelamiento:** último release (etiqueta) sobre `main` |
| 12:00–14:00 | Solo `hotfix/*`. Ensayo de la demo sobre `main` |

Si a las 10:00 B03 no está en verde, se entrega con los cinco módulos y el retiro queda como primer trabajo posterior: la demo no se arriesga por limpieza.

## 11. Límites que la CI no reemplaza

- Comprar, liberar faenas, cambiar el stock oficial o reasignar cuadrillas lo firma una persona. Ninguna prueba en verde autoriza eso.
- La CI corre en modo demo: sin claves reales, sin WhatsApp y con datos ficticios.
- Repositorio público: nunca `.env`, claves, tokens, teléfonos ni datos personales, tampoco en logs.
- Una respuesta fija de demo no prueba un flujo en producción. El release marca cada caso como `live`, `demo` o `pending`.

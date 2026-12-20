# Vigila2 · agentes para la obra

> **Las obras no se atrasan por falta de datos. Se atrasan porque nadie los cruza a tiempo.**

Vigila2 es un equipo de agentes de IA que cruza bodega, programa y avisos de la obra, y deja **una sola propuesta lista para que una persona la firme**. Para quien está en terreno es un botón: habla, saca una foto o responde por WhatsApp.

Hack CChC 2026 · Track 02 «Agentes para la obra» · datos de demostración ficticios (Obra A, Edificio Mirador Los Aromos).

![Gemelo digital 3D de la obra con la red de agentes](ideas/assets/screenshots/view-3d.png)

## El problema

En obra, el material vive en una planilla, el programa en otro archivo, los avisos en WhatsApp y la firma en papel. El jefe de obra se entera de que falta material el día en que la cuadrilla ya está detenida.

Es la curva de MacLeamy llevada a la obra: **cada día que pasa, corregir cuesta más y queda menos margen para decidir.** Vigila2 adelanta la decisión.

| El caso de la demo | |
|---|---|
| Tabiquería del piso 3 necesita | 120 planchas |
| En bodega | 130 |
| Reservadas para otro frente | − 30 |
| Realmente disponibles | 100 |
| **Faltan** | **20** |

El dato existía. Estaba repartido en tres lugares y nadie hizo la resta.

## Cómo funciona

```text
persona en obra ──► Gestión de casos ──► Inventario      (¿cuánto hay de verdad?)
 (voz, foto,            │           └──► Planificación   (¿qué faena se detiene y cuándo?)
  WhatsApp)             ▼
                 una sola propuesta ──► la persona firma ──► queda registrado con su evidencia
```

| Módulo | Qué hace |
|---|---|
| **Inventario** | Calcula lo realmente disponible (stock menos reservas), detecta faltantes y prepara el pedido en borrador. |
| **Planificación** | Lee el Gantt y las restricciones, calcula holguras y avisa qué faena se va a detener. |
| **Gestión de casos** | Coordina a los otros dos, pregunta lo que falta saber, junta todo en un mensaje y pide la firma. Responde «¿cómo vamos?» por web, voz o WhatsApp. |

Tres reglas que no se negocian:

- **Las cuentas las hace el código**, no el modelo de IA.
- **Los agentes proponen; una persona firma** comprar, liberar faenas, cambiar el stock oficial o mover cuadrillas.
- **Si falta un dato, se pregunta.** No se inventa y no se identifica a personas.

## La consola

| Panel «¿Cómo vamos?» | Mapa 2D desde el plano |
|---|---|
| ![Panel de control](ideas/assets/screenshots/view-dashboard.png) | ![Mapa 2D](ideas/assets/screenshots/view-2d.png) |

| Gestión de casos | Inventario |
|---|---|
| ![Gestión de casos](ideas/assets/screenshots/view-cases.png) | ![Inventario](ideas/assets/screenshots/view-inventory.png) |

| Planificación | Gemelo digital 3D |
|---|---|
| ![Planificación](ideas/assets/screenshots/view-planning.png) | ![Gemelo 3D](ideas/assets/screenshots/view-3d.png) |

## Ejecutarlo en local

Necesitas [Node.js](https://nodejs.org) 22 o superior. Nada más: la web parte en **modo demo**, sin claves.

```bash
git clone https://github.com/hack-cchc-2026/vigila2.git
cd vigila2/apps/web
npm install
npm run dev
```

Abre <http://localhost:5173>. Las vistas están en el menú lateral:

| Vista | Dirección |
|---|---|
| Panel de control | `?view=dashboard` |
| Mapa 2D | `?view=2d` |
| Gemelo digital 3D | `?view=3d` |
| Gestión de casos | `?view=cases` |
| Inventario | `?view=inventory` |
| Planificación | `?view=planning` |
| Centro de operaciones | `?view=operations` |
| Simulación | `?view=simulation` |

### Con los agentes (opcional)

Los agentes son Supabase Edge Functions (Deno). Deno corre con `npx`, sin instalar nada.

```bash
# en la raíz del repo
cp .env.example .env        # completa las claves; el .env nunca se sube
npx supabase functions serve inventory --env-file .env
```

```bash
curl -X POST http://localhost:54321/functions/v1/inventory \
  -H "Content-Type: application/json" \
  -d '{"caseId":"demo-1","agent":"inventory","request":"shortage_forecast","context":{}}'
```

Sin `ANTHROPIC_API_KEY`, cada agente responde su demo. Con `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`, la web consulta los faltantes en vivo.

### Pruebas

```bash
npx -y deno@2 test --allow-env --allow-read --allow-net --allow-sys supabase/functions/
npm --prefix apps/web run build
node apps/web/tests/navigation.ts
```

## Estado

| Hecho | Falta |
|---|---|
| Consola web con 8 vistas | Firma con datos reales (hoy solo en demo) |
| Stock neto y faltantes, con pruebas | Planificación editable desde la web |
| Restricciones y holguras sobre el Gantt, con pruebas | Que un aviso de terreno abra un caso |
| Orquestador que junta una voz y espera la firma | Probarlo en una obra real |
| «¿Cómo vamos?» por web y WhatsApp | |

## Tecnología

React 19 · Vite · Three.js · daisyUI · Supabase (Postgres + Edge Functions en Deno) · Claude · LangGraph · WhatsApp con Kapso.

## Más

- Presentación: [`ideas/assets/presentations/pitch/index.html`](ideas/assets/presentations/pitch/index.html)
- Arquitectura: [`REMATCH.md`](REMATCH.md) · Equipo y ramas: [`PLANNING.md`](PLANNING.md) · Índice: [`ideas/index.md`](ideas/index.md)
- Para asistentes de código: [`AGENTS.md`](AGENTS.md)

**Equipo:** Exequiel · Cristofer · Mauricio · Matías · Diego.

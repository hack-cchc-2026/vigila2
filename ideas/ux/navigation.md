# Navegación de la consola

## Hoy

| Pieza | Qué hace | Dónde |
|---|---|---|
| Sidebar | `dui-drawer` + `dui-menu` con las secciones General, Módulos, Sistema agéntico y Simulación. Los módulos muestran su ID | `app/AppShell.tsx`, `app/navigation.ts:32` |
| Ancho | Fijo desde 1024 px y contraíble a iconos (se recuerda en el navegador). Bajo 1024 px se abre con «Abrir menú» sobre la vista | `app/AppShell.tsx` |
| Teclado | Al abrir en celular el foco entra al menú, el resto queda inerte, Esc cierra y devuelve el foco. El destino activo lleva `aria-current="page"` | `app/AppShell.tsx` |
| Otra ventana | Ctrl + clic abre la vista en otra pestaña (no comparte las firmas simuladas) | `app/AppShell.tsx` |
| `?view=` | `history.pushState`: «Atrás» vuelve a la vista anterior. Valor desconocido o retirado → `2d` | `app/navigation.ts:46-49`, `app/Root.tsx` |
| Carga | El 2D se carga directo; las demás vistas con `lazy` y «Cargando…» | `app/Root.tsx:8-14,69` |
| Estado compartido | `paso` (desde `step3d`) y `firmados` se elevan a `Root` y los comparten 3D, dashboard, los tres módulos y Modo Dios | `app/Root.tsx:20-32` |
| Atajos PWA | «Mapa 3D» y «Dashboard y WhatsApp» | `apps/web/public/manifest.webmanifest:18-20` |

### Parámetros de URL vigentes

| Parámetro | Vista | Efecto | Se escribe |
|---|---|---|---|
| `view=dashboard\|2d\|3d\|cases\|inventory\|planning\|operations\|simulation` | todas | Vista activa | sí |
| `step=0..4` | 2D | Momento de la demo: 1 faltante · 2 pregunta · 3 respondida (Piso 2) · 4 firmada | no |
| `step3d=1..9` | 3D, dashboard, módulos, Modo Dios | Paso de la historia de Libera. Un valor inválido abre el paso 1 | sí |
| `zone=<id>` | 3D | Abre la ficha de una zona (`bod`, `acA`, `acB`, `p2`, `p3`, `p4`, `fach`, `bomba`, `ofi`, `prev`, `acc`) | no |
| `inventory=simulation` | 3D | Abre la simulación de Bodega (solo `localhost` o `127.0.0.1`) | sí |

Los parámetros se conservan al cambiar de vista. «Revisar en el gemelo» quita `zone` e `inventory` para que se vea la tarjeta de firma.

Retirados: `view=modules|architecture|building` vuelve al 2D; `sender`, `scanner`, `mode` y `yolo` se ignoran y se queda la vista pedida (`?view=3d&scanner=1` sigue en 3D, `tests/navigation.ts`).

## Pantallas base

| Pantalla | Qué hay | Qué falta |
|---|---|---|
| Centro de operaciones | Jerarquía M5 → M2 y M3, todo «Inactivo · sin misiones»; comunicaciones, cronología y consumo vacíos. No lanza llamadas al modelo | Backend de eventos |
| Modo Dios | Reloj de la historia (avanzar, retroceder, reiniciar con firmas), se detiene en la decisión pendiente; simulación local de Bodega | Acontecimientos del escenario (botones deshabilitados) |

## Pendiente de la consola

- El menú cuenta lo que espera a una persona: «Gestión de casos» (preguntas, firmas y confirmación de salida) e «Inventario» (salida por confirmar). Contraído, o en celular sobre «Abrir menú», es un punto (`app/Root.tsx`, `app/AppShell.tsx`).
- Bajo 1024 px todo botón, selector y enlace del menú mide 48 px o más (`app/shell.css`, `tests/navigation.ts`); los pasos del 3D forman una fila deslizable que mantiene visible el paso actual. En escritorio se usan los tamaños de daisyUI.

### Criterios de aceptación

- [x] Cada entrada abre su destino con la URL de la tabla, y «Atrás» vuelve a la vista anterior (`tests/navigation.ts`).
- [ ] Recargar deja a la persona en el mismo punto: vista y `step3d` sí; zona cerrada y firmas no (B6).
- [x] Una vista retirada abre 2D. Un modo retirado se ignora: `?view=3d&scanner=1` conserva 3D (`tests/navigation.ts`).
- [x] Un pendiente de firma visible en la consola lleva a la tarjeta de firma en un toque, desde «Gestión de casos» y desde el KPI del dashboard (`tests/navigation.ts`).
- [x] Se recorre con teclado (Tab, Enter, Esc) y el destino activo lleva `aria-current="page"`.

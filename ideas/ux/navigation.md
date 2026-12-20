# Navegación de la consola

## Hoy

| Pieza | Qué hace | Dónde |
|---|---|---|
| Pestañas | `dui-tabs` con «Mapa 2D · Obra», «Mapa 3D · Libera» y «Dashboard + WhatsApp» | `apps/web/src/app/Root.tsx:27-37` |
| `?view=` | Se escribe con `history.replaceState` al cambiar de pestaña. Valor desconocido o retirado → `2d` | `Root.tsx:13,19-24` |
| Carga | El 2D se carga directo; 3D y dashboard con `lazy` y «Cargando…» | `Root.tsx:6-7,39-42` |
| Estado compartido | `paso` y `firmados` de la historia de Libera se elevan a `Root` y los comparten 3D y dashboard | `Root.tsx:15-17` |
| Panel lateral | Cada vista tiene su `<aside>`: tarjetas del 2D, `m3d-panel` del 3D, `wa` del dashboard | `SiteView.tsx:79`, `site-map/SiteMap3D.tsx:102`, `integrations/whatsapp/WhatsAppPanel.tsx:36` |
| Atajos PWA | «Mapa 3D» y «Dashboard y WhatsApp» | `apps/web/public/manifest.webmanifest:18-20` |

### Parámetros de URL vigentes

| Parámetro | Vista | Efecto | Se escribe |
|---|---|---|---|
| `view=2d\|3d\|dashboard` | todas | Pestaña activa | sí |
| `step=0..4` | 2D | Momento de la demo: 1 faltante · 2 pregunta · 3 respondida (Piso 2) · 4 firmada | no |
| `step3d=1..9` | 3D, dashboard | Paso de la historia de Libera | no |
| `zone=<id>` | 3D | Abre la ficha de una zona (`bod`, `acA`, `acB`, `p2`, `p3`, `p4`, `fach`, `bomba`, `ofi`, `prev`, `acc`) | no |
| `inventory=simulation` | 3D | Abre la simulación de Bodega (solo `localhost` o `127.0.0.1`) | sí |

Retirados: `view=modules|architecture|building` vuelve al 2D; `sender`, `scanner`, `mode` y `yolo` se ignoran y se queda la vista pedida (`?view=3d&scanner=1` sigue en 3D, `tests/navigation.ts:91-95`).

## Consola propuesta

```text
Vigila2 · Obra A
├─ Vistas
│  ├─ Mapa 2D · Obra          ?view=2d
│  ├─ Mapa 3D · Libera        ?view=3d
│  └─ Dashboard               ?view=dashboard
└─ Módulos
   ├─ Bodega                  ?view=3d&zone=bod        (+ simulación local)
   ├─ Planificación           — falta pantalla —
   └─ Casos                   ?view=2d (tarjeta de pregunta o firma)
```

Los [canales](channels.md) acompañan a las vistas: el panel de WhatsApp está en el dashboard y la barra de voz en el mapa 3D.

```mermaid
flowchart LR
  C[Consola] --> V[Vistas]
  C --> M[Módulos]
  V --> V2[Mapa 2D] & V3[Mapa 3D] & VD[Dashboard]
  M --> MB[Bodega] --> V3
  M --> MP[Planificación] -.falta.-> X[(sin pantalla)]
  M --> MC[Casos] --> V2
  VD --> KW[Panel de WhatsApp]
  V3 --> KV[Barra de voz]
```

### Reglas de la consola

- Un módulo no es una vista nueva: abre la vista que ya lo muestra, con el parámetro que lleva al punto exacto (`zone`, `step`, `inventory`).
- Cada entrada muestra cuántos pendientes tiene (preguntas abiertas, firmas, salidas por confirmar). Un pendiente lleva directo a su tarjeta (cierra B5).
- Al volver, recuperar paso y zona desde la URL. Compartir las firmas simuladas en `Root` y consultar las decisiones reales en `approvals`. Una URL nunca acredita una firma.
- Planificación no aparece como entrada activa hasta tener pantalla. Mientras tanto, se muestra deshabilitada con «Próximamente» o se omite.
- En celular (360 px) la consola se pliega; en notebook queda fija a la izquierda. Botones de 48 px o más.
- Componentes: `dui-menu` para la lista, `dui-badge` para los pendientes, `dui-drawer` para plegar en celular. Sin `dui-modal`.

### Criterios de aceptación

- [ ] Cada entrada abre su destino con la URL de la tabla, y recargar deja a la persona en el mismo punto.
- [ ] Una vista retirada abre 2D. Un modo retirado se ignora: `?view=3d&scanner=1` conserva 3D (`tests/navigation.ts`).
- [ ] Un pendiente de firma visible en la consola lleva a la tarjeta de firma en un toque.
- [ ] Se recorre con teclado (Tab, Enter, Esc) y el destino activo lleva `aria-current="page"`.

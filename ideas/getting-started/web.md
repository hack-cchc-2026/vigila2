# apps/web · mapa, dashboard y canales

```bash
cd apps/web
npm install
npm run dev            # http://localhost:5173
```

Se navega desde el sidebar; además de las vistas de abajo están `?view=cases`, `inventory`, `planning`, `operations` y `simulation`. Flujos de usuario de cada vista y módulo: [`ideas/ux/`](../ux/index.md).

| Modo | Cómo |
|---|---|
| Demo (sin claves) | Botón ▶ avanza la historia. `?step=1..4` salta directo: 1 faltante · 2 pregunta · 3 respondida · 4 firmada |
| En vivo | Copiar `.env.example` a `.env.local` con la URL y la anon key de Supabase. Lee `zones`, `questions`, `approvals`, `inventory` |

## Mapa 3D · Libera (`?view=3d`)

`?view=3d&step3d=1..9` salta a un paso. Código: `src/app/site-map/`.

| Qué | URL directa |
|---|---|
| Agente visible | `?view=3d&step3d=8` |
| Ficha de zona | `?view=3d&zone=p3` |
| Bodega | `?view=3d&zone=bod` |
| Simulación de inventory (solo `localhost` o `127.0.0.1`) | `?view=3d&inventory=simulation` |
| Voz | barra inferior |
| Dashboard + WhatsApp | `?view=dashboard` |

Las vistas retiradas (`?view=modules|architecture|building`) vuelven al mapa 2D; `?sender`, `?scanner` y `?yolo` se ignoran.

### PWA

`public/manifest.webmanifest` + `src/sw.ts` (servido como `/sw.js`). Atajos: Mapa 3D y Dashboard y WhatsApp.

**Planos:** `npm run drawings` regenera `public/drawings/*.svg` desde `ideas/sources/site-a/drawings/`.

**Coordenadas de `zones.polygon`:** metros, origen en el cruce eje 1 / eje A, x hacia el eje 9, y hacia el eje D.

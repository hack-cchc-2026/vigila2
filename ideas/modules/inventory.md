---
id: M2
status: current
module: inventory
source: REMATCH.md
verified_at: 2026-12-19
---

# M2 · inventory

Recibe `Mission` y devuelve `Result` mediante `serveAgent`. Solo lee datos. No registra recepciones, modifica stock, compra ni escribe aprobaciones. Case-management gestiona la firma.

Entrada: `supabase/functions/inventory/index.ts`  
Reglas: `supabase/functions/_shared/modules/inventory/`

## Simulación operativa aislada · cemento, losa P4

Usa el mismo `resolve` de inventory con movimientos ficticios en memoria. No necesita Docker, Supabase, Claude ni los demás agentes.

Desde la raíz, en dos terminales:

```powershell
npx -y deno@2 run --no-lock --allow-net=127.0.0.1:8787 --allow-env=AGENT_MODEL supabase/functions/_shared/modules/inventory/simulation/server.ts
```

```powershell
npm --prefix apps/web run dev -- --port 5173 --strictPort
```

Abrir [Simulación de inventory](http://localhost:5173/?view=3d&inventory=simulation).

1. Indicar la reserva inicial (0 a 20 sacos) y pulsar **Iniciar simulación**.
2. Cada 5 segundos avanza un evento: guía de 40 y luego observación de una posible salida. Confirmar la cantidad, corregirla o descartar. Una observación no descuenta stock.
3. El agente prepara el borrador según el faltante. La firma simulada habilita las entregas, no cambia el saldo.
4. Con reserva cero y salida de 15: 45 disponibles de 80, faltan 35. Tras la firma, llegan 12 y luego 23. Si se rechaza, el faltante queda abierto.

### Verificar la salida con WhatsApp (opcional)

```powershell
npx -y deno@2 test --no-lock --allow-env --allow-read --allow-sys --deny-net supabase/functions/_shared/modules/inventory/tests/whatsapp_test.ts
```

Para mensajes reales, coordinar con Matías. Secretos: `INVENTORY_FOREMAN`, `INVENTORY_REPLY_URL` (termina en `/inventory/whatsapp`), `INVENTORY_LINK_TOKEN`. Local: `INVENTORY_WHATSAPP_URL`.

## Demo local sin secretos

```powershell
npx -y deno@2 run --allow-env --allow-read --allow-sys --allow-net=0.0.0.0:8000 supabase/functions/inventory/index.ts
```

```powershell
$mission = @{ caseId = 'demo-1'; agent = 'inventory'; request = 'shortage_forecast'; context = @{} }
Invoke-RestMethod http://127.0.0.1:8000 -Method Post -ContentType 'application/json' -Body ($mission | ConvertTo-Json)
```

Solo los casos `demo-*` sin configuración de base usan el ejemplo local: 130 − 30 = 100, faltan 20 para cubrir 120.

## Pedidos

- `query_stock` o `net_available`: `context.material` y `acopioId` opcionales.
- `forecast_shortages`, `shortage_forecast`, `weekly_meeting` y `constraint_created`: admiten `actividad` y `fecha`.
- `delivery_note_received`, `document_scanned`, `outbound_movement_confirmed` y `voucher_recorded`: `context.movimientoId` debe identificar una fila confirmada y con evidencia en `stock_movements`.
- `prepare_order` o `context.prepararPedido: true`: ante faltantes sin dudas, devuelve borradores y `humanAction: "approval"`.
- `query` con `context.pregunta` usa Claude para elegir una herramienta. El cálculo es de TypeScript.

## Consistencia del inventario

- La función `read_inventory_snapshot()` entrega inventory, requirements y movimientos
  confirmados en una sola instantánea de PostgreSQL.
- Un movimiento se compara con el corte oficial mediante `confirmed_at`, no mediante
  su fecha de creación.
- Una fila histórica confirmada sin `confirmed_at` no se cuenta: Bodega pide
  conciliación en vez de inventar cuándo se confirmó.
- Cambiar `stock` o `reserved` actualiza automáticamente `inventory.updated_at`.

## Pruebas

```powershell
npx -y deno@2 test --allow-env --allow-read --allow-sys --allow-net supabase/functions/_shared/modules/inventory/
```

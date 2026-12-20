# Módulo · Bodega (`inventory`, M2)

Bodega cuenta, cruza y avisa. **No cambia stock oficial, no compra y no firma**: eso lo hace una persona. Ficha técnica: [`ideas/modules/inventory.md`](../../modules/inventory.md). Código web: `apps/web/src/modules/inventory/`.

| Entrada en la consola | Destino hoy |
|---|---|
| Inventario (M2) | `?view=inventory`: saldo, salida por confirmar, faltante, movimientos del Acopio A, panel de Bodega (demo) y consulta en vivo |
| Bodega en el gemelo | `?view=3d&zone=bod` |
| Bodega · Simulación | `?view=3d&inventory=simulation`, también desde «Modo Dios» (solo `localhost` o `127.0.0.1`) |
| Stock del Acopio A | tarjeta «Acopio A · planchas yeso-cartón» en `?view=2d` (solo lectura) |

Con Supabase configurado, la pantalla de Inventario tiene además «Consultar obra · en vivo» en una tarjeta aparte: consulta solo al pulsarlo y no mezcla sus cifras con la demo de Libera.

## Flujo 1 · Confirmar una salida observada (historia 3D)

**Tarea:** validar que salieron los 15 sacos que el conteo no encuentra.
**Rol:** bodeguero.
**Entrada:** pasos 5 «Consumo» o 6 «Conteo», en `?view=inventory` o en el 3D: el panel de Bodega trae el botón de confirmar. En el paso 6 del 3D el botón principal «Revisar salida» abre ese panel. «Gestión de casos» la lista como pendiente.
**Salida:** el saldo pasa de «≈» a confirmado y se desbloquean los pasos 7-9.
**Decisión humana:** confirmación de la salida.
**Gestos:** 1 («Confirmar salida de 15 sacos · Demo»).

| # | Estado | Qué ve | Qué hace avanzar |
|---|---|---|---|
| 1 | Resumen | «Bodega · Demo», «Cemento · Acopio A», «≈ N / 80 sacos», «Salida por confirmar · 15 sacos» y el botón de confirmar | «Confirmar salida de 15 sacos · Demo», o tocar el resumen para ver el detalle |
| 2 | Detalle (`zone=bod`) | Saldo confirmado, salida observada (−15), saldo proyectado, «Faltarían N sacos» | «Confirmar salida de 15 sacos · Demo» |
| 3 | Confirmado | «Faltan N sacos» o «Material suficiente» | «Siguiente» en el panel del paso |

Datos: `estadoBodega(paso, firmados)` (`availability.ts:7-22`), que usa `asignar` del dominio de `inventory`. Escribe `firmados[pasoConteo]` en memoria.
Brecha: no se puede corregir la cantidad ni descartar la observación; eso solo existe en la simulación.

## Flujo 2 · Consultar la obra en vivo

**Tarea:** ver qué partidas de la obra real tienen faltante.
**Rol:** bodeguero, jefe de obra.
**Entrada:** «Consultar obra · en vivo» en `?view=inventory`, o el conmutador «Historia 3D | Consultar obra» del panel de Bodega en el 3D (solo con Supabase).
**Salida:** lista de partidas con «Faltan N» o «Cubierto».
**Decisión humana:** ninguna.
**Gestos:** 1.

| Estado | Qué ve | Código |
|---|---|---|
| Procesando | «Consultando existencias…» | `SiteInventory.tsx:62` |
| Resultado | Partida, material, fecha, «disponible / necesita unidad» y la insignia | `SiteInventory.tsx:64-76` |
| Vacío | «Sin partidas para mostrar.» | `SiteInventory.tsx:77` |
| Error | «No se pudo consultar Bodega. Verifica la conexión y la función desplegada.» + «↻ Actualizar» | `SiteInventory.tsx:61` |

Datos: POST `functions/v1/inventory` `forecast_shortages` (proxy de Vite) con tiempo máximo de 12 s; se refresca solo con Realtime de `inventory` y `constraints`. Rechaza un `Result` de demo (`data.demo`) para no mezclar la obra real con Libera.
Aparte, al abrir el panel se pide el mismo pronóstico para mostrar una alerta «Bodega: faltan…»; si falla, no se avisa (B2, `InventoryPanel.tsx:15-39`).

## Flujo 3 · Simulación local de Bodega

**Tarea:** practicar la verificación de una salida y el pedido en borrador con un reloj simulado.
**Rol:** bodeguero; capataz por WhatsApp (opcional).
**Entrada:** «Simulación de Bodega» en el panel del 3D o `?view=3d&inventory=simulation`, abriendo la web en `localhost` o `127.0.0.1` (puertos 5173 o 4173). Requiere el [servidor local](../../modules/inventory.md) en `127.0.0.1:8787`.

**Antes de iniciar:** si el panel indica «WhatsApp activo», la salida dispara un mensaje real al capataz de prueba. Para practicar sin envíos, usar la configuración local sin WhatsApp. Los movimientos se comparten entre las pestañas conectadas al mismo servidor y quedan en memoria.
**Salida:** «Necesidad cubierta. Bodega no libera la faena.» o «Pedido rechazado. El faltante sigue abierto.»; «Volver al mapa».
**Decisión humana:** confirmar o descartar la salida; «Simular firma» o «Rechazar» el borrador.
**Gestos hasta la primera decisión:** 2 («Iniciar simulación», «Confirmar salida»).

```mermaid
stateDiagram-v2
  [*] --> lista
  lista --> revision: Iniciar simulación (reserva)
  revision --> descarga: reloj · guía +40
  descarga --> salida: reloj · conteo con posible salida
  salida --> pedido: Confirmar salida / Descartar observación
  pedido --> pedido: Registrar guía
  pedido --> cubierta: Registrar guía que cubre el faltante
  pedido --> despacho: Simular firma
  pedido --> rechazada: Rechazar
  despacho --> parcial: reloj · guía parcial
  despacho --> cubierta: reloj · guía final
  parcial --> cubierta: reloj · guía final
  cubierta --> [*]
  rechazada --> [*]
```

Fases del motor: `supabase/functions/_shared/modules/inventory/simulation/state.ts:2-11` y `engine.ts:117-166`. El reloj avanza en el servidor; el navegador solo observa y envía decisiones.

| Fase | Texto clave | Acciones |
|---|---|---|
| `lista` | «Define la reserva inicial…» | «Iniciar simulación» |
| `salida` | «El conteo de Bodega da N sacos menos. El saldo no cambia hasta verificar la salida.» | «Confirmar salida», «Descartar observación»; si WhatsApp está activo, «Confirmar manualmente» plegado |
| `pedido` con borrador | «Pedido en borrador · N sacos. La firma solo simula el despacho.» | «Simular firma», «Rechazar», «Registrar guía» |
| `revision`, `descarga`, `despacho`, `parcial` | «Esperando la primera guía…», «Verificando el acopio con el conteo simulado…», «En camino: N sacos. Esperando guía…» | «Pausar» / «Reanudar» |
| cualquiera menos `lista` | Actividad de Bodega, «Ver evidencia (N)» | «Reiniciar simulación» → «Sí, reiniciar» |

Estados de red (`simulation.ts:20-46`): sin servidor, «Sin conexión al simulador local. Reintentando…»; saldo cambiado, «El saldo cambió. Revisa la última actualización.» (409); tiempo agotado, «No se pudo verificar la acción. Comprueba el historial antes de repetirla.». Es el mejor ejemplo de estados completos de la web.

## Criterios de aceptación

- [x] Paso 6 del 3D: no se avanza sin «Confirmar salida de 15 sacos · Demo».
- [ ] «Consultar obra» muestra los cuatro estados (procesando, resultado, vacío, error) y nunca mezcla datos de Libera.
- [ ] Simulación: una observación no descuenta stock hasta confirmarla; rechazar deja el faltante abierto.
- [ ] Con reserva 0 y salida 15: 45 de 80, faltan 35 (`ideas/modules/inventory.md`).
- [x] Ninguna pantalla de Bodega compra ni cambia stock oficial.

Comprobado el 20-dic-2026 en el navegador: los marcados. «Consultar obra» desde Inventario se probó con un Supabase simulado (resultado; no vacío ni error). La simulación (requiere el servidor local) no se volvió a probar.

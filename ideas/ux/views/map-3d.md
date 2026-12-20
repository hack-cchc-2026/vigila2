# Vista · Mapa 3D · Libera (`?view=3d`)

Historia ficticia de una semana de faena (losa P4, cemento). Código: `apps/web/src/app/site-map/SiteMap3D.tsx`, datos en `apps/web/src/demo/scenarios/libera.ts`. Todo es demo: no hay modo en vivo para esta historia.

## Flujo: llevar la losa P4 al hormigonado sin paro

**Tarea:** seguir la semana paso a paso, confirmar lo que Bodega observó y firmar lo que el agente propone.
**Rol:** jefe de obra (firma); bodeguero (confirma la salida).
**Entrada:** sidebar → «Gemelo digital 3D», `?view=3d&step3d=1..9`, `?view=3d&zone=<id>` para una ficha, o «Revisar en el gemelo» desde «Gestión de casos» o «Modo Dios».
**Salida esperada:** paso 9 «Hormigonado», con las tres firmas hechas.
**Decisión humana:** confirmar una salida (paso 5 o 6) y tres aprobaciones (pasos 2, 7 y 8).
**Gestos hasta cada decisión:** 1 («Aprobar» o «Confirmar salida…»), más «Siguiente» entre pasos.

### Los nueve pasos

| # | Chip | Qué pasa | Bloquea avanzar |
|---|---|---|---|
| 1 | Conexión | El agente aprende el mapa de la obra | — |
| 2 | Reunión | La reunión semanal se dibuja sobre el plano | Firma: «confirmar las restricciones de la reunión» |
| 3 | 7:30 | Cada cuadrilla sabe a qué frente ir | — |
| 4 | Guía | Entra un camión y Bodega registra la guía | — |
| 5 | Consumo | Se usan 15 sacos y nadie lo avisa | — |
| 6 | Conteo | Bodega cuenta lo que queda | Confirmar la salida observada de 15 sacos si sigue pendiente |
| 7 | Decide | Luz roja en la losa y compra en borrador | Firma: «firmar la OC de 40 sacos» |
| 8 | Despacho | Llega el segundo camión y se propone liberar | Firma: «liberar la restricción del cemento» |
| 9 | Hormigonado | Se hormigona la losa sin detenerse | — |

```mermaid
flowchart LR
  P1[1 Conexión] --> P2[2 Reunión]
  P2 -- Aprobar --> P3[3 7:30] --> P4[4 Guía] --> P5[5 Consumo] --> P6[6 Conteo]
  P6 -- Confirmar salida --> P7[7 Decide]
  P7 -- Aprobar OC --> P8[8 Despacho]
  P8 -- Aprobar liberación --> P9[9 Hormigonado]
```

### Pantallas del panel (`aside.m3d-panel`)

| Pantalla | Qué ve la persona | Qué hace avanzar |
|---|---|---|
| Pestaña «Paso N» | Título, «El agente ve», «El agente hace», resumen de Bodega, «Restricciones en el mapa» y, si toca, la tarjeta de firma | «Siguiente →» (`dui-btn-primary`, abajo) |
| Firma pendiente | Tarjeta con borde `warning`: «Jefe de obra: <qué se firma>» y «Aprobar». El botón principal dice «Falta la firma» y queda deshabilitado | «Aprobar» → «Firmado» con borde `success` |
| Salida por revisar (pasos 5 y 6) | El resumen de Bodega muestra «Confirmar salida de 15 sacos · Demo». En el paso 6 el botón principal dice «Revisar salida» y abre el panel de Bodega | «Confirmar salida de 15 sacos · Demo» (un toque, ya en el resumen) |
| Pestaña «Zona» | Ficha de la zona elegida (clic en el 3D, en un pin o `?zone=`). Si hay firma pendiente, el botón dice «Ver firma pendiente» y vuelve al paso | «Paso N» o Esc |
| Bodega (`zone=bod` o `acA`) | Panel de Bodega completo y la ficha de zona plegada | ver [Bodega](../modules/inventory.md) |

Otros controles: botones «1 · Conexión» … «9 · Hormigonado» (deshabilitados después de la primera decisión pendiente desde el paso actual), «Paso anterior» (←), red de agentes (`RedAgent`), barra de voz ([`channels.md`](../channels.md#voz)) y «Simulación de Bodega» (solo `localhost` o `127.0.0.1`).
Teclado: → avanza si no falta nada, ← retrocede, Esc cierra la zona (`SiteMap3D.tsx:77`); con Alt, Ctrl o Cmd no hacen nada. No se anuncia en pantalla.

### Datos

- Lee: `PASOS`, `ZONAS`, `AGENTES_POR_PASO`, `parosHasta`, `historialZona` (`libera.ts`); `estadoBodega` (`modules/inventory/availability.ts`).
- Escribe: `firmados` en memoria de `Root` y `step3d` en la URL. Nada llega a la base.
- Evidencia: «El agente ve / hace», pines de restricciones, historial de la zona y el saldo de Bodega calculado por el código.

### Estados

| Estado | Hoy |
|---|---|
| Inactivo | Paso actual con «Siguiente» |
| Aprobación | Tarjeta de firma con borde `warning` |
| Éxito | «Firmado» con `CircleCheck` |
| Cargando | «Cargando…» mientras llega el chunk 3D (`Root.tsx:69`) |
| Error / sin conexión | La historia usa datos locales. «Consultar obra» y la simulación tienen [estados de red propios](../modules/inventory.md). |

### Brechas

- B6: `zone` se lee al abrir y no se escribe: tras cerrar la ficha, salir y volver al 3D la reabre. Recargar conserva el paso y pierde las firmas.
- B10 (parcial): desde el paso 1 no se puede saltar ninguna decisión; `?view=3d&step3d=9` sigue llegando sin firmas y deja ir a los chips anteriores (`Root.tsx:22-24`).
- La firma no ofrece «Rechazar»: la historia solo avanza aprobando.
- Los atajos de teclado no se muestran.

### Criterios de aceptación

- [x] `?view=3d&step3d=2` muestra la tarjeta de firma y «Falta la firma» deshabilitado.
- [x] «Aprobar» cambia a «Firmado» y habilita «Siguiente».
- [x] En el paso 6, los chips 7-9 están bloqueados hasta «Confirmar salida de 15 sacos · Demo».
- [ ] Desde cualquier paso, un chip posterior a una firma o confirmación pendiente está bloqueado: se cumple avanzando desde el paso 1, no al entrar por URL (B10).
- [x] `?view=3d&zone=p3` abre la pestaña «Zona · Piso 3»; Esc vuelve al paso (la URL conserva `zone`, B6).
- [x] Ir al dashboard y volver conserva el paso y las firmas (estado en `Root`).
- [x] El canvas `.m3d canvas.lienzo-3d` se dibuja (`tests/navigation.ts`).

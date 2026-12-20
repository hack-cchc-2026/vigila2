# Vista · Dashboard + WhatsApp (`?view=dashboard`)

Resumen de la semana de Libera. Código: `apps/web/src/app/Dashboard.tsx`. Datos: `apps/web/src/demo/scenarios/libera.ts`. Todo es demo; el panel de WhatsApp se documenta en [`channels.md`](../channels.md#whatsapp).

## Flujo: ¿cómo vamos?

**Tarea:** entender en un vistazo el estado de la semana y saber qué falta firmar.
**Rol:** jefe de obra, oficina técnica.
**Entrada:** sidebar → «Dashboard», `?view=dashboard` o el atajo de la PWA. Comparte el paso (`step3d`) con el 3D y los módulos.
**Salida:** la persona sabe el estado; si hay algo por firmar, «Revisar en el gemelo» (en el KPI) abre la tarjeta.
**Decisión humana:** ninguna en esta vista.
**Gestos:** 0 para leer; 1 para «Escuchar informe» o cambiar el momento.

```mermaid
flowchart TD
  A[Abrir Dashboard] --> B[KPIs del paso actual]
  B --> C{¿Qué necesita?}
  C -- Otro momento --> D[Selector «Momento de la semana»] --> B
  C -- Escuchar --> E[«Escuchar informe» · voz del navegador]
  C -- Detalle --> F[«Ver tabla» en cada gráfico]
  C -- Preguntar --> G[Panel WhatsApp]
  C -- Firmar --> I["KPI «por firmar» → «Revisar en el gemelo» · tarjeta de firma"]
```

### Pasos

| # | Pantalla | Por qué existe | Qué hace avanzar | Rama |
|---|---|---|---|---|
| 1 | Cabecera «¿Cómo vamos?» · «Al paso N · chip: título» | Contexto del momento | Selector de paso (`dui-select`) | Cambia el paso compartido y la URL; los pasos tras una decisión pendiente están deshabilitados |
| 2 | KPIs: restricciones liberadas, vencidas, HH detenidas abiertas, sacos de cemento losa P4, **por firmar** (firmas y confirmación de salida pendientes hasta el paso), PPC | Lo esencial en seis cifras | — | «por firmar» > 0 muestra «Revisar en el gemelo» |
| 3 | Gráficos: PPC por semana, paros por zona, restricciones por estado | Tendencia y causa | «Ver tabla» / «Ver gráfico» | Vacío: «Sin paros.» |
| 4 | Informe hablado | Escuchar con las manos ocupadas | «Escuchar informe» (`dui-btn-primary`) | Sin síntesis de voz, no suena y no avisa |

### Datos

- Lee: `PASOS`, `SEMANA`, `ZONAS`, `parosHasta` (`libera.ts`); `estadoBodega`; `informeDelDia` y `approvalsThrough` (`modules/case-management/reporting/report.ts`, `libera.ts`).
- Escribe: el paso compartido de `Root`. Nada en la base.
- Evidencia: tablas de cada gráfico y resumen del paso actual.

### Brechas

- Sin modo en vivo: el dashboard no lee `approvals`, `constraints` ni `field_reports`.
- Los tooltips de los gráficos dependen del mouse; la alternativa accesible es «Ver tabla».

### Criterios de aceptación

- [x] Muestra «¿Cómo vamos?», «restricciones liberadas» y el panel «Vigila2 · Obra» (`tests/navigation.ts`).
- [x] Cambiar el momento actualiza KPIs y gráficos, y el 3D abre en ese paso.
- [x] Con una firma pendiente, «por firmar» ≥ 1 y el informe dice «Pendiente de tu firma».
- [x] El informe y el KPI cuentan las mismas firmas pendientes.
- [x] El primer mensaje de WhatsApp sigue al selector (`tests/navigation.ts`).
- [x] «Ver tabla» muestra los mismos números que el gráfico.
- [x] «Revisar en el gemelo», bajo «por firmar», lleva a la tarjeta de firma del 3D (`tests/navigation.ts`).

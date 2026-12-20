# Vista · Dashboard + WhatsApp (`?view=dashboard`)

Resumen de la semana de Libera. Código: `apps/web/src/app/Dashboard.tsx`. Datos: `apps/web/src/demo/scenarios/libera.ts`. Todo es demo; el panel de WhatsApp se documenta en [`channels.md`](../channels.md#whatsapp).

## Flujo: ¿cómo vamos?

**Tarea:** entender en un vistazo el estado de la semana y saber qué falta firmar.
**Rol:** jefe de obra, oficina técnica.
**Entrada:** pestaña «Dashboard + WhatsApp», `?view=dashboard` o el atajo de la PWA. Hereda el paso del 3D (`step3d`).
**Salida:** la persona sabe el estado; para actuar vuelve al 3D (no hay enlace, B5).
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
  C -- Firmar --> H[Volver a la pestaña Mapa 3D] -.falta enlace.-> I[Tarjeta de firma]
```

### Pasos

| # | Pantalla | Por qué existe | Qué hace avanzar | Rama |
|---|---|---|---|---|
| 1 | Cabecera «¿Cómo vamos?» · «Al paso N · chip: título» | Contexto del momento | Selector de paso (`dui-select`) | Cambia también el paso del 3D |
| 2 | KPIs: restricciones liberadas, vencidas, HH detenidas abiertas, sacos de cemento losa P4, **por firmar** (acumula las firmas pendientes hasta el paso), PPC | Lo esencial en seis cifras | — | «por firmar» > 0 no lleva a la firma (B5) |
| 3 | Gráficos: PPC por semana, paros por zona, restricciones por estado | Tendencia y causa | «Ver tabla» / «Ver gráfico» | Vacío: «Sin paros.» |
| 4 | Informe hablado | Escuchar con las manos ocupadas | «Escuchar informe» (`dui-btn-primary`) | Sin síntesis de voz, no suena y no avisa |

### Datos

- Lee: `PASOS`, `SEMANA`, `ZONAS`, `parosHasta` (`libera.ts`); `estadoBodega`; `informeDelDia` (`modules/case-management/reporting/report.ts:8-23`).
- Escribe: el paso compartido de `Root`. Nada en la base.
- Evidencia: tablas de cada gráfico y resumen del paso actual.

### Brechas

- B5: «por firmar» es solo una cifra.
- B11: el indicador y «¿Qué tengo por firmar?» en la demo acumulan los pendientes. «Escuchar informe» e «Informe del día» en la demo solo consideran el paso actual (`Dashboard.tsx:26`, `report.ts:22,44-48`).
- Sin modo en vivo: el dashboard no lee `approvals`, `constraints` ni `field_reports`.
- Los tooltips de los gráficos dependen del mouse; la alternativa accesible es «Ver tabla».

### Criterios de aceptación

- [ ] Muestra «¿Cómo vamos?», «restricciones liberadas» y el panel «Vigila2 · Obra» (`tests/navigation.ts`).
- [ ] Cambiar el momento actualiza KPIs y gráficos, y el 3D abre en ese paso.
- [ ] Con una firma pendiente en el paso actual, «por firmar» ≥ 1 y el informe dice «Pendiente de tu firma».
- [ ] El informe y el KPI cuentan las mismas firmas pendientes (hoy no: en `?view=dashboard&step3d=9` sin firmas el KPI dice 3 y el informe «Nada pendiente de firma», B11).
- [ ] «Ver tabla» muestra los mismos números que el gráfico.
- [ ] Tocar «por firmar» lleva a la tarjeta de firma del 3D (pendiente, B5).

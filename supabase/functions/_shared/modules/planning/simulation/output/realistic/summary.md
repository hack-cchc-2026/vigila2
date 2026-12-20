# Simulación masiva · agente Restricciones

Datos ficticios de la Obra A. Semilla 2027, 52 semanas (2027-08-02 a 2028-07-28), escenarios sorteados por semana.
Generado con `simulacion/simular.ts`; el Excel sale de `simulation/excel.ts`.

## Volumen

| Entidad | Cantidad |
|---|---:|
| actividades | 113 |
| reuniones | 52 |
| restricciones | 1.024 |
| compromisos | 636 |
| movimientos | 7.375 |
| evidencias | 8.395 |
| mensajes | 3.301 |
| aprobaciones | 1.068 |
| necesidades | 181 |
| llamadasAgente | 10.345 |

Tiempo total: 0.5 s.

## Validación del agente

| Regla | Valor | Resultado |
|---|---:|---|
| Ninguna restricción se libera sin una aprobación firmada que la incluya (revisado al liberar) | 0 | ✅ |
| No hay restricciones abiertas duplicadas (tipo + actividad + origen) | 0 | ✅ |
| No se piden dos firmas a la vez para la misma restricción | 0 | ✅ |
| Responsables solo por rol del catálogo (sin nombres) | 0 | ✅ |
| Estados válidos (abierta, en_riesgo, liberada) | 0 | ✅ |
| Toda propuesta de liberación trae evidencia documental (no solo referencias internas) | 0 | ✅ |
| El agente no lanza errores | 0 | ✅ |

Inconsistencias inyectadas: rol_con_nombre 12, compromiso_repetido 8, descripcion_vacia 8, evidencia_duplicada 53, aprobacion_sin_firma 33, aprobacion_inexistente 53, tipo_invalido 8, faltante_sin_reservas 4, guia_sin_actividad 4, faltante_duplicado 2.

## Seguimiento manual vs Vigila2 (modelo experimental)

Mismas restricciones y mismos tiempos de respuesta. En el modelo manual el faltante se detecta el día en que se necesita
y una restricción pendiente se retoma cada semana con probabilidad 0.5. **No es una medición de obra.**

| Indicador | Manual | Vigila2 |
|---|---:|---:|
| Restricciones con fecha en el periodo | 861 | 861 |
| PCR (% liberadas a tiempo) | 54.9 | 71.2 |
| Restricciones vencidas | 388 | 248 |
| Días-restricción de atraso (suma por restricción) | 2495 | 842 |
| Días hábiles de detención (espera de 100 actividades al partir) | 670 | 130 |
| Anticipación media del aviso (dh) | 10.8 | 12.5 |
| PPC simulado (% actividades listas al partir) | 15 | 53 |
| Cierre medio de avisos de terreno (dh, 133 avisos) | 11.8 | 6 |

PCR, PPC y detención cuentan restricciones del lookahead (reunión, material y actividad previa); los avisos se miden aparte.
Material se evalúa contra el día en que se necesita. Mismo tiempo de firma y mismo corte final en los dos modelos.

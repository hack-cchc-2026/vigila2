# Simulación masiva · agente Restricciones

Datos ficticios de la Obra A. Semilla 2027, 52 semanas (2027-08-02 a 2028-07-28), escenarios sorteados por semana.
Generado con `simulacion/simular.ts`; el Excel sale de `simulation/excel.ts`.

## Volumen

| Entidad | Cantidad |
|---|---:|
| actividades | 113 |
| reuniones | 52 |
| restricciones | 3.438 |
| compromisos | 3.158 |
| movimientos | 7.426 |
| evidencias | 11.684 |
| mensajes | 9.919 |
| aprobaciones | 3.788 |
| necesidades | 181 |
| llamadasAgente | 17.000 |

Tiempo total: 1.0 s.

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

Inconsistencias inyectadas: rol_con_nombre 40, compromiso_repetido 41, descripcion_vacia 35, tipo_invalido 43, aprobacion_sin_firma 187, evidencia_duplicada 212, aprobacion_inexistente 209, faltante_sin_reservas 6, guia_sin_actividad 8, faltante_duplicado 1.

## Seguimiento manual vs Vigila2 (modelo experimental)

Mismas restricciones y mismos tiempos de respuesta. En el modelo manual el faltante se detecta el día en que se necesita
y una restricción pendiente se retoma cada semana con probabilidad 0.5. **No es una medición de obra.**

| Indicador | Manual | Vigila2 |
|---|---:|---:|
| Restricciones con fecha en el periodo | 3141 | 3141 |
| PCR (% liberadas a tiempo) | 66.1 | 75.6 |
| Restricciones vencidas | 1065 | 766 |
| Días-restricción de atraso (suma por restricción) | 8021 | 2552 |
| Días hábiles de detención (espera de 100 actividades al partir) | 1329 | 199 |
| Anticipación media del aviso (dh) | 14 | 14.5 |
| PPC simulado (% actividades listas al partir) | 4 | 37 |
| Cierre medio de avisos de terreno (dh, 147 avisos) | 12.9 | 6.4 |

PCR, PPC y detención cuentan restricciones del lookahead (reunión, material y actividad previa); los avisos se miden aparte.
Material se evalúa contra el día en que se necesita. Mismo tiempo de firma y mismo corte final en los dos modelos.

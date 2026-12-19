# Simulación masiva · agente Restricciones

Datos ficticios de la Obra A. Semilla 2027, 52 semanas (2027-08-02 a 2028-07-28), escenarios sorteados por semana.
Generado con `simulacion/simular.ts`; el Excel sale de `simulacion/excel.py`.

## Volumen

| Entidad | Cantidad |
|---|---:|
| actividades | 113 |
| reuniones | 52 |
| restricciones | 3.425 |
| compromisos | 3.155 |
| movimientos | 8.057 |
| evidencias | 12.296 |
| mensajes | 9.943 |
| aprobaciones | 3.914 |
| necesidades | 181 |
| llamadasAgente | 17.598 |

Tiempo total: 1.0 s.

## Validación del agente

| Regla | Valor | Resultado |
|---|---:|---|
| Ninguna restricción se libera sin una aprobación firmada que la incluya | 0 | ✅ |
| No hay restricciones abiertas duplicadas (tipo + actividad + origen) | 0 | ✅ |
| Responsables solo por rol del catálogo (sin nombres) | 0 | ✅ |
| Estados válidos (abierta, en_riesgo, liberada) | 0 | ✅ |
| Toda propuesta de liberación lleva evidencia | 0 | ✅ |
| El agente no lanza errores | 0 | ✅ |

Inconsistencias inyectadas: rol_con_nombre 41, compromiso_repetido 42, descripcion_vacia 36, tipo_invalido 38, aprobacion_sin_firma 247, evidencia_duplicada 202, aprobacion_inexistente 227, faltante_sin_reservas 6, guia_sin_actividad 6, faltante_duplicado 3.

## Seguimiento manual vs Vigila2 (modelo experimental)

Mismas restricciones y mismos tiempos de respuesta. En el modelo manual el faltante se detecta el día en que se necesita
y una restricción pendiente se retoma cada semana con probabilidad 0.5. **No es una medición de obra.**

| Indicador | Manual | Vigila2 |
|---|---:|---:|
| Restricciones con fecha en el periodo | 3153 | 3153 |
| PCR (% liberadas a tiempo) | 64.6 | 76 |
| Restricciones vencidas | 1116 | 757 |
| Días hábiles de detención | 8149 | 2617 |
| Anticipación media del aviso (dh) | 13.9 | 14.3 |
| PPC simulado (% actividades listas al partir) | 8 | 30 |
| Cierre medio de avisos de terreno (dh, 135 avisos) | 12.6 | 6.3 |

PCR y PPC cuentan restricciones del lookahead (reunión, material y actividad previa); los avisos se miden aparte.

# Simulación masiva · agente Restricciones

Datos ficticios de la Obra A. Semilla 2027, 52 semanas (2027-08-02 a 2028-07-28), escenarios sorteados por semana.
Generado con `simulacion/simular.ts`; el Excel sale de `simulacion/excel.py`.

## Volumen

| Entidad | Cantidad |
|---|---:|
| actividades | 113 |
| reuniones | 52 |
| restricciones | 1.042 |
| compromisos | 637 |
| movimientos | 8.057 |
| evidencias | 9.128 |
| mensajes | 3.478 |
| aprobaciones | 1.143 |
| necesidades | 181 |
| llamadasAgente | 11.157 |

Tiempo total: 0.6 s.

## Validación del agente

| Regla | Valor | Resultado |
|---|---:|---|
| Ninguna restricción se libera sin una aprobación firmada que la incluya | 0 | ✅ |
| No hay restricciones abiertas duplicadas (tipo + actividad + origen) | 0 | ✅ |
| Responsables solo por rol del catálogo (sin nombres) | 0 | ✅ |
| Estados válidos (abierta, en_riesgo, liberada) | 0 | ✅ |
| Toda propuesta de liberación lleva evidencia | 0 | ✅ |
| El agente no lanza errores | 0 | ✅ |

Inconsistencias inyectadas: rol_con_nombre 8, compromiso_repetido 7, descripcion_vacia 9, evidencia_duplicada 52, aprobacion_sin_firma 76, aprobacion_inexistente 55, tipo_invalido 11, guia_sin_actividad 5, faltante_duplicado 3, faltante_sin_reservas 2.

## Seguimiento manual vs Vigila2 (modelo experimental)

Mismas restricciones y mismos tiempos de respuesta. En el modelo manual el faltante se detecta el día en que se necesita
y una restricción pendiente se retoma cada semana con probabilidad 0.5. **No es una medición de obra.**

| Indicador | Manual | Vigila2 |
|---|---:|---:|
| Restricciones con fecha en el periodo | 862 | 862 |
| PCR (% liberadas a tiempo) | 54.5 | 68.8 |
| Restricciones vencidas | 392 | 269 |
| Días hábiles de detención | 2506 | 1063 |
| Anticipación media del aviso (dh) | 10.9 | 12.3 |
| PPC simulado (% actividades listas al partir) | 20 | 39 |
| Cierre medio de avisos de terreno (dh, 149 avisos) | 12.9 | 6.2 |

PCR y PPC cuentan restricciones del lookahead (reunión, material y actividad previa); los avisos se miden aparte.

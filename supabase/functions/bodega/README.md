# Bodega

Recibe `Mision` y devuelve `Resultado` mediante `servirAgente`. Solo lee datos. No registra
recepciones, modifica stock, compra ni escribe aprobaciones. El Orquestador gestiona la firma.

## Simulación operativa aislada · cemento, losa P4

Usa el mismo `resolver` de Bodega con movimientos ficticios en memoria. No necesita
Docker, Supabase, Claude ni los demás agentes. No hay que desplegar el simulador.
Desde la raíz del repositorio, en dos terminales:

```powershell
npx -y deno@2 run --no-lock --allow-net=127.0.0.1:8787 --allow-env=MODELO_AGENTES supabase/functions/bodega/simulacion/servidor.ts
```

```powershell
npm --prefix apps/web run dev -- --port 5173 --strictPort
```

Abrir [Simulación de Bodega](http://localhost:5173/?vista=3d&bodega=simulacion).
Si la web ya está en el puerto 5173, solo hace falta el primer comando.

1. Indicar la reserva inicial (0 a 20 sacos) y pulsar **Iniciar simulación**.
2. Cada 5 segundos avanza un evento: guía de 40 y luego observación de una posible salida.
   Confirmar la cantidad, corregirla o descartar. Una observación no descuenta stock.
3. El agente prepara el borrador según el faltante. Se puede ingresar otra guía antes
   de decidir. La firma simulada habilita las entregas, no cambia el saldo.
4. Con reserva cero y salida de 15: 45 disponibles de 80, faltan 35. Tras la firma,
   llegan 12 y luego 23. Si se rechaza, el faltante queda abierto.

El proceso local envía eventos al navegador (SSE) y mantiene una sesión por equipo,
incluso al recargar o salir del mapa. **Reiniciar simulación** o detener Deno con
`Ctrl+C` borra solo la sesión ficticia. Las cantidades nunca llegan a la base de la obra.

### Verificar la salida con el WhatsApp de Matías (opcional)

Por defecto no se envía nada. Para probar la integración completa con Kapso simulado,
sin teléfono, credenciales ni acceso de red durante la prueba:

```powershell
npx -y deno@2 test --no-lock --allow-env --allow-read --allow-sys --deny-net supabase/functions/bodega/pruebas/whatsapp_test.ts
```

Para una prueba **con mensajes reales** coordinar con Matías antes de activar:

1. El agente `whatsapp` debe ejecutar esta versión y conservar su webhook firmado y
   configuración de Kapso. En sus secretos definir `BODEGA_CAPATAZ` (destinatario de
   prueba autorizado, con código de país), `BODEGA_RESPUESTA_URL` (HTTPS terminado en
   `/bodega/whatsapp`, dirigido solo al puerto 8788) y `BODEGA_ENLACE_TOKEN` (secreto
   aleatorio compartido de al menos 32 caracteres). No publicar el puerto 8787.
   Si ambos procesos corren directamente en la misma máquina, el retorno puede ser
   `http://127.0.0.1:8788/bodega/whatsapp`. Desde Supabase remoto, localhost no sirve.
2. En el `.env` local ignorado por Git configurar solo el mismo `BODEGA_ENLACE_TOKEN`
   y `BODEGA_WHATSAPP_URL` (URL completa de la función de Matías, con su ruta
   `/functions/v1/whatsapp`). No usar variables `VITE_` ni copiar claves de Kapso.
   Sustituir el comando del simulador por este, cambiando `proyecto.supabase.co`
   por el **host** de la función. No requiere modificar el webhook.

```powershell
npx -y deno@2 run --no-lock --env-file=.env --allow-env=MODELO_AGENTES,BODEGA_ENLACE_TOKEN,BODEGA_WHATSAPP_URL --allow-net=127.0.0.1:8787,127.0.0.1:8788,proyecto.supabase.co supabase/functions/bodega/simulacion/servidor.ts --whatsapp
```

3. Con una conversación de prueba habilitada para mensajes de texto, iniciar la
   simulación. Al detectar la salida, Bodega pide `verificar_salida_simulada` al
   agente. El capataz responde **por texto** con la referencia recibida, por ejemplo
   `AB12CD34 15 P3` (corregir cantidad y piso según corresponda) o `AB12CD34 NO`.
   Solo se acepta la primera decisión válida para esa salida. Confirmar en el panel
   o reiniciar invalida la referencia anterior. El pedido sigue pendiente de firma.

Si no se verifica el envío o no llega respuesta, confirmar manualmente en el panel.
Para desactivar el enlace, volver al comando sin `--whatsapp` y retirar el retorno de
prueba. Nada de esto modifica el inventario oficial.

## Demo local sin secretos

Desde la raíz, sin `SUPABASE_URL` ni `SUPABASE_SERVICE_ROLE_KEY`, en dos terminales PowerShell:

```powershell
npx -y deno@2 run --allow-env --allow-read --allow-sys --allow-net=0.0.0.0:8000 supabase/functions/bodega/index.ts
```

```powershell
$mision = @{ casoId = 'demo-1'; agente = 'bodega'; pedido = 'faltante_previsto'; contexto = @{} }
Invoke-RestMethod http://127.0.0.1:8000 -Method Post -ContentType 'application/json' -Body ($mision | ConvertTo-Json)
```

Solo los casos `demo-*` sin configuración de base usan el ejemplo local: 130 − 30 = 100,
faltan 20 para cubrir 120. Un error de Supabase nunca se reemplaza por datos de ejemplo.

## Integración

- `consultar_stock` o `disponible_neto`: `contexto.material` y `acopioId` opcionales.
- `proyectar_faltantes`, `faltante_previsto`, `reunion_semanal` y `restriccion_creada`:
  además admiten `actividad` y `fecha` (horizonte inclusivo `AAAA-MM-DD`). Se asume que
  `necesidades` contiene demanda pendiente, no cubierta por las reservas ya descontadas.
  Se asigna el saldo por fecha y, en empate, por ID. El acopio es el origen, no el destino.
- `guia_recibida`, `documento_escaneado`, `salida_confirmada` y `vale_registrado`:
  `contexto.movimientoId` debe identificar una fila confirmada y con evidencia en `movimientos`.
  Sin ese vínculo se pide confirmación. Una foto o los `items` del escaneo no bastan.
  Las entradas requieren origen `guia`. **Convención por validar con el equipo**:
  `inventario.actualizado` es el corte inclusivo del stock oficial; solo se aplican movimientos
  posteriores según `creado`. Si se confirma tarde un movimiento anterior, hay que conciliarlo
  con el saldo oficial. Una misma operación física debe conservar su ID.
- `preparar_pedido` o `contexto.prepararPedido: true` en un evento de movimiento o reunión:
  ante faltantes sin dudas, devuelve `datos.borradores` y `requierePersona: true`.
- `consulta` con `contexto.pregunta` usa Claude (`ANTHROPIC_API_KEY`) para elegir una
  herramienta. El cálculo y la respuesta numérica son de TypeScript.

El Orquestador actual enruta a Bodega `reunion_semanal`, `salida_confirmada`,
`guia_recibida` y `documento_escaneado`. Los demás pedidos son llamadas directas.

## Pruebas

```powershell
npx -y deno@2 test --allow-env --allow-read --allow-sys --allow-net supabase/functions/bodega/
```

Las pruebas simulan Supabase y Claude. La de firma ejecuta el grafo con memoria local.

# Canales · WhatsApp y voz

Los canales no son módulos: llevan la misma pregunta a `reporting` (en vivo) o a las reglas de la demo. Las respuestas por WhatsApp o voz pueden llevar emojis; la interfaz no.

## WhatsApp

Código: `apps/web/src/integrations/whatsapp/WhatsAppPanel.tsx`, montado a la derecha del [dashboard](views/dashboard.md). En la obra real el mensaje entra por Kapso → `whatsapp` → `reporting` → `{text}` → Kapso.

**Tarea:** preguntar «¿cómo vamos?» sin abrir el sistema.
**Rol:** jefe de obra, capataz.
**Entrada:** panel «Vigila2 · Obra» en `?view=dashboard`; en la obra, el número de WhatsApp.
**Salida:** la respuesta en el chat (y en voz si se mandó una nota de voz).
**Decisión humana:** ninguna.
**Gestos:** 1 (respuesta rápida) o mantener el micrófono.

```mermaid
sequenceDiagram
  actor P as Persona
  participant W as Panel WhatsApp
  participant R as reporting
  participant D as Reglas demo
  P->>W: respuesta rápida, texto o nota de voz
  W->>W: espera 700 ms
  alt Supabase configurado
    W->>R: POST {question}
    R-->>W: {text}
  end
  opt sin Supabase, error o sin texto
    W->>D: responder(texto, paso, firmados)
    D-->>W: respuesta de la historia de Libera
  end
  W-->>P: burbuja (y voz si fue nota de voz)
```

| Elemento | Texto o acción |
|---|---|
| Primer mensaje | «🕕 Reporte de las 18:00» con `informeDelDia` |
| Respuestas rápidas | «¿Cómo vamos?», «Informe del día», «¿Qué falta para el jueves?», «¿Qué tengo por firmar?», «¿Hay paros?» |
| Texto | campo «Mensaje» + Enter |
| Nota de voz | mantener «Grabar nota de voz»; sin dictado: «Dictado no disponible: usa Chrome o Edge» |
| Modo | cabecera «en vivo (base de datos)» o «demo», según las variables de entorno |

Brecha B3: si `reporting` falla, la cabecera sigue diciendo «en vivo» y la respuesta sale de la demo sin aviso. Corrección: marcar la burbuja «Respuesta local (sin conexión)».

## Voz

Código: `apps/web/src/integrations/voice/Assistant.tsx`, barra inferior del [3D](views/map-3d.md).

**Tarea:** preguntar con las manos ocupadas.
**Rol:** jefe de obra en terreno.
**Entrada:** «Mantén y pregunta» (`dui-btn-primary`) o el campo «o escribe: ¿cómo vamos?».
**Salida:** globo con la pregunta y la respuesta; se lee en voz alta si el parlante está activo.
**Decisión humana:** ninguna.
**Gestos:** 1 (mantener, hablar, soltar).

| Estado | Qué ve |
|---|---|
| Inactivo | «Mantén y pregunta» |
| Capturando | «Escuchando… suelta para preguntar» (botón `error`, pulsando) y la transcripción parcial |
| Respuesta | Globo con la pregunta y la respuesta; «Cerrar» detiene la voz |
| Error | Mensaje del dictado en el globo |
| Sin dictado | Botón deshabilitado: «Dictado no disponible en este navegador»; queda el campo de texto |

Responde siempre con las reglas de la demo (`responder` de `report.ts`), también en vivo; en la simulación de Bodega responde con `resumenSimulado`.

## Criterios de aceptación

- [x] «¿Qué tengo por firmar?» nombra, en demo, todas las firmas y confirmaciones pendientes hasta el paso actual.
- [ ] Una respuesta que no vino de `reporting` se marca como local (pendiente, B3).
- [x] Sin dictado, ambos canales permiten escribir.
- [ ] Ninguna respuesta nombra personas.

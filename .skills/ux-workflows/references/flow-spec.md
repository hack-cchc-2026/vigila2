# Plantilla · especificación de un flujo

Cópiala en la ficha del flujo en `ideas/ux/` (vista, módulo o flujo cruzado; índice en `ideas/ux/index.md`) y resúmela en la descripción del PR. Corta lo que no aplique. Cada dato va una sola vez.

```markdown
## Flujo: <nombre corto>

**Tarea:** qué quiere lograr la persona, en una frase.
**Rol:** jefe de terreno, bodeguero, capataz… (rol, nunca nombre).
**Entrada:** desde dónde llega (vista, zona, QR, `?param`, WhatsApp).
**Salida:** qué ve al terminar y adónde vuelve.
**Decisión humana:** ninguna | pregunta | aprobación (qué se firma).
**Gestos hasta la decisión:** N.

### Pasos

| # | Pantalla o estado | Por qué existe | Qué hace avanzar | Rama o recuperación |
|---|---|---|---|---|
| 1 | Captura | … | Voz o toque | Sin permiso de micrófono → escribir o tocar una opción |
| 2 | Agente trabajando | … | Respuesta del agente | Error → reintentar sin perder la captura |
| 3 | Propuesta | … | «Confirmar» | «Corregir» edita en el lugar |
| 4 | Cierre | … | — | «Deshacer» durante 5 s |

### Datos

- Lee: tablas o funciones (`functions/v1/<route>`, `request`).
- Escribe: qué tabla cambia y quién firma.
- Evidencia que se muestra: …

### Variaciones que cambian el flujo

- Modo demo y modo en vivo: …
- Celular y notebook: …

### Preguntas abiertas

- …
```

## Preguntas de control

- ¿Qué necesita la persona y en qué contexto está (obra, oficina, con guantes, con apuro)?
- ¿Qué dato puede deducir el agente para no pedírselo?
- ¿Qué pasa si la persona se va a mitad del flujo y vuelve?
- ¿Qué pasa sin señal?
- ¿Hay algún paso que exista solo porque el código lo necesita y la persona no?

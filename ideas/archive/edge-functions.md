> **Histórico.** Este archivo se conserva como antecedente. La arquitectura vigente está en [`REMATCH.md`](../../REMATCH.md) y [`ideas/index.md`](../index.md).

# Propuesta técnica: un proyecto Supabase con un agente por Edge Function

> **Actualizado:** la versión final está en [plan-maestro.md](plan-maestro.md). Cambia una decisión: sí usamos **LangGraph.js** (TypeScript), con su checkpointer en Postgres en lugar de la tabla `misiones`.

**Idea para conversar; no es una decisión tomada.** Recoge lo que dibujamos en la pizarra (un orquestador al centro, agentes especializados alrededor y un solo repo donde cada integrante aporta funcionalidades) y le da una forma técnica que permita desarrollar en paralelo.

Fotos de la pizarra: [problema y funcionalidades](pizarra-2-problema.jpeg) · [orquestador y agentes](pizarra-1-arquitectura.jpeg).

Complementa a [sistema-multiagente-para-la-obra.md](sistema-multiagente-para-la-obra.md): ese documento dice **qué** hacen los agentes; este propone **cómo** se construyen y cómo mantienen la continuidad.

## Problema que atacamos

Mala gestión de los recursos dentro de la obra: **materiales** y **tiempo**, con muchos actores involucrados (Track 02 · Agents para la obra).

## La idea en una frase

Un solo proyecto Supabase. Cada agente es una **Edge Function** (TypeScript/Deno) del mismo proyecto, y todos comparten el **estado de la obra en Postgres**. Ahí vive la continuidad.

## Estructura del repo

```
supabase/
  migrations/          ← contrato común: tablas de la obra
  functions/
    _shared/           ← tipos, cliente Supabase, formato de evento y misión
    orquestador/       ← ORQ: recibe eventos, reparte misiones, pide aprobación
    bodega/            ← stock, reservas, pedidos, recepciones y proveedores
    camaras/           ← foto del acopio y lectura de guías de despacho
    planos/            ← lectura de planos con IA
    legal/             ← control de normativa y permisos
    presupuesto/       ← revisión de presupuesto, papeleo y costo de esperar
    cuadrillas/        ← frentes habilitados, personal y secuencia
front/                 ← supervisión y aprobaciones (no otra app de formularios)
```

Los agentes de la pizarra y los de las otras propuestas calzan así:

| Edge Function | Pizarra | Sistema multiagente | Obra Continua |
|---|---|---|---|
| `orquestador` | ORQ | Orquestador de obra | Administrador |
| `bodega` | Almacén | Disponibilidad de materiales | Abastecimiento |
| `cuadrillas` | — | Impacto en cuadrillas y secuencia | Cuadrillas |
| `presupuesto` | Rev. presupuesto / papeleo | — | Riesgo económico |
| `camaras` | Cámaras | (entrada: fotos) | — |
| `planos` | Planos | Planificación de frentes (lee el programa) | Planificación |
| `legal` | Op. legal | — | — |

El **seguimiento de compromisos** no es una función aparte: lo hace el orquestador con la tabla `misiones` y la revisión periódica (ver abajo).

## Desarrollo en paralelo

- Cada integrante es dueño de una o más funciones en `supabase/functions/<agente>/`, trabaja en su rama y abre un PR.
- Cada función se prueba sola en local con `supabase functions serve <agente>` y se despliega sola con `supabase functions deploy <agente>`.
- Lo único compartido es `migrations/` (las tablas) y `_shared/` (los tipos). **Se acuerdan juntos antes de separarse**, y cualquier cambio ahí va en un PR propio.

## La continuidad

Una Edge Function no guarda memoria: se ejecuta, responde y termina. Por eso la continuidad vive en la base de datos.

| Tabla | Para qué |
|---|---|
| `eventos` | Todo lo que pasa: guía leída, proveedor avisa atraso, foto del acopio, reunión semanal |
| `restricciones` | Cada restricción abierta: frente, fecha necesaria, responsable, estado y evidencia |
| `misiones` | Trabajo encargado a un agente: `pendiente → en_curso → resuelta` o `esperando_aprobacion` |
| `aprobaciones` | Lo que debe decidir una persona (orden de compra, cambio de programa, reasignación) |
| `auditoria` | Qué hizo cada agente, con qué datos y por qué |

### Un ciclo completo

Ejemplo: el hormigón para la losa del jueves viene atrasado.

1. **Llega un evento.** Se inserta en `eventos` y un *database webhook* llama a `orquestador`.
2. **El orquestador reparte.** Abre o actualiza la restricción y crea misiones para `bodega`, `cuadrillas` y `presupuesto`, que corren en paralelo.
3. **Cada agente resuelve su parte** y escribe el resultado en su misión, con la evidencia.
4. **Se espera a la persona.** Con todos los resultados, el orquestador arma una sola propuesta y la deja en `aprobaciones`. La misión queda en `esperando_aprobacion`.
5. **Se retoma.** El jefe de obra aprueba o corrige desde el front; un trigger vuelve a llamar al orquestador, que aplica lo aprobado.
6. **Revisión periódica.** `pg_cron` (por ejemplo cada 15 minutos) busca misiones trabadas, reintenta, revisa la ventana de las próximas 72 h y hace seguimiento hasta cerrar **con verificación**: una promesa del proveedor no equivale a recepción.

### Mala conexión en terreno

Si alguien en terreno se queda sin señal, el evento queda guardado y se procesa cuando vuelve la conexión. Nada se pierde ni se da por confirmado sin evidencia.

## Autonomía y control

La autonomía se define en el backend (permisos por función y estados de la misión), no solo en los prompts.

- **El sistema hace solo:** leer registros, calcular brechas, contactar responsables, proponer y hacer seguimiento.
- **Decide una persona:** comprar, reasignar cuadrillas, modificar el programa oficial y autorizar faenas.

## Decisiones técnicas a conversar

- **TypeScript en todo el backend.** Las Edge Functions corren en Deno. ~~LangGraph no aplica~~ **Decidido en el plan maestro:** LangChain.js + LangGraph.js en TypeScript; el checkpointer Postgres de LangGraph reemplaza la tabla `misiones`. FastMCP (Python) queda fuera.
- **Archivos** (fotos del acopio, guías, planos) en Supabase Storage.
- **El front** se entera de los cambios con Supabase Realtime, sin recargar.
- **Secretos** (claves del LLM y de Supabase) como *secrets* de Supabase o en `.env`, que ya está en el `.gitignore`. Nunca en el repo: es público.

## Próximos pasos

1. Acordar el esquema de las 5 tablas y el formato de misión (~1 hora, todo el equipo).
2. Repartir las funciones entre los integrantes.
3. Armar el esqueleto: `supabase init`, la primera migración y una función vacía por agente.
4. Cerrar un ciclo de punta a punta con un solo caso (materiales) antes de sumar más agentes.

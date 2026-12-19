// Pestaña «Arquitectura»: qué usamos, dónde está en el repo, qué función cumple y de quién es.
import type { Estado } from "../nucleos/datos";

export interface Pieza {
  capa: "Agentes" | "Datos" | "Canales" | "Vista" | "Entrega";
  tecnologia: string;
  donde: string;
  funcion: string;
  dueno: string;
  estado: Estado;
}

export const PIEZAS: Pieza[] = [
  { capa: "Agentes", tecnologia: "Claude (SDK oficial de Anthropic)", donde: "supabase/functions/_shared/llm.ts", funcion: "El modelo de todos los agentes: leer una foto o un texto y devolverlo con forma fija, redactar, y decidir qué herramienta consultar.", dueno: "Todos", estado: "demo" },
  { capa: "Agentes", tecnologia: "LangGraph.js", donde: "supabase/functions/orquestador/grafo.ts", funcion: "El grafo del orquestador: reparte el evento a los agentes en paralelo, junta todo en una voz y se detiene hasta la firma.", dueno: "Todos", estado: "demo" },
  { capa: "Agentes", tecnologia: "Zod · contrato Misión / Resultado", donde: "supabase/functions/_shared/contrato.ts", funcion: "Lo que el orquestador pide y lo que cada agente devuelve: resumen, datos, evidencia y si requiere persona.", dueno: "Todos (PR propio)", estado: "hecho" },
  { capa: "Agentes", tecnologia: "Supabase Edge Functions (Deno)", donde: "supabase/functions/<agente>/index.ts", funcion: "Donde corre cada agente. Cada uno solo escribe su resolver(mision).", dueno: "Cada dueño", estado: "demo" },
  { capa: "Datos", tecnologia: "Supabase Postgres", donde: "supabase/migrations/ · seed.sql", funcion: "Zonas, inventario, necesidades, restricciones, avisos, preguntas, aprobaciones, eventos y auditoría.", dueno: "Todos (PR propio)", estado: "hecho" },
  { capa: "Datos", tecnologia: "Supabase Realtime", donde: "apps/web/src/datos.ts", funcion: "El mapa cambia de color solo cuando cambia una zona, llega una pregunta o se firma.", dueno: "Exequiel", estado: "hecho" },
  { capa: "Canales", tecnologia: "WhatsApp con Kapso", donde: "supabase/functions/whatsapp", funcion: "Entra el mensaje de la obra, se clasifica (pregunta, aviso, guía) y se responde. Reporte de las 18:00.", dueno: "Matías", estado: "demo" },
  { capa: "Canales", tecnologia: "Voz del navegador (Web Speech)", donde: "apps/web/src/voz", funcion: "Mantener el botón, preguntar «¿cómo vamos?» y escuchar la respuesta.", dueno: "Exequiel", estado: "hecho" },
  { capa: "Canales", tecnologia: "YOLO-World en el navegador (ONNX)", donde: "apps/web/src/camara · src/red", funcion: "La cámara reconoce los materiales del presupuesto en el mismo celular. Las personas salen difuminadas y no se cuentan.", dueno: "Exequiel", estado: "hecho" },
  { capa: "Canales", tecnologia: "Red de cámaras en la WiFi", donde: "apps/web/vite.config.ts · src/red", funcion: "Cada celular es un punto del mapa. Desde el notebook se elige un equipo y se enciende su cámara.", dueno: "Exequiel", estado: "hecho" },
  { capa: "Vista", tecnologia: "React + Vite + three.js", donde: "apps/web/src", funcion: "Mapa 2D, mapa 3D de Libera, dashboard, núcleos y esta pestaña.", dueno: "Exequiel", estado: "hecho" },
  { capa: "Vista", tecnologia: "PWA (manifest + service worker)", donde: "apps/web/public", funcion: "Se instala en el celular como una app y abre en el mapa 3D. Falta probar la instalación en un celular.", dueno: "Exequiel", estado: "demo" },
  { capa: "Entrega", tecnologia: "Vercel + Supabase", donde: "apps/web (raíz del despliegue)", funcion: "La web pública para el jurado y las funciones de los agentes en la nube.", dueno: "Exequiel", estado: "plan" },
];

export interface ParteAgente {
  agente: string;
  dueno: string;
  archivo: string;
  usa: string;
  para: string;
  esfuerzo: "low" | "medium" | "high";
}

/** Dónde escribe cada uno su parte con el modelo. Todas las funciones salen de _shared/llm.ts. */
export const PARTES: ParteAgente[] = [
  { agente: "Orquestador", dueno: "Todos", archivo: "orquestador/grafo.ts", usa: "redactar", para: "Una sola voz para el jefe de obra y la pausa de la firma.", esfuerzo: "low" },
  { agente: "Vigía", dueno: "Exequiel", archivo: "vigia/index.ts", usa: "extraer", para: "Convertir lo que contó la cámara en «salió un pallet» y armar la pregunta de un toque.", esfuerzo: "low" },
  { agente: "Bodega", dueno: "Cristofer", archivo: "bodega/index.ts", usa: "conHerramientas", para: "Consultar stock, reservas y guías; el neto y el faltante los calcula el código, no el modelo.", esfuerzo: "medium" },
  { agente: "Restricciones", dueno: "Mauricio", archivo: "restricciones/index.ts", usa: "conHerramientas", para: "Cruzar el Gantt con las restricciones abiertas y proponer qué frente se puede liberar.", esfuerzo: "medium" },
  { agente: "Escaneo", dueno: "Mauricio", archivo: "escaneo/index.ts", usa: "extraer (con foto)", para: "Leer guía, vale o factura y devolver la Lectura que ya espera la web.", esfuerzo: "low" },
  { agente: "Aviso", dueno: "Matías", archivo: "aviso/index.ts", usa: "extraer", para: "Pasar una voz o una foto a un aviso: qué, dónde, si hay peligro. Se mira el aviso, no a la persona.", esfuerzo: "low" },
  { agente: "WhatsApp", dueno: "Matías", archivo: "whatsapp/index.ts", usa: "extraer", para: "Clasificar el mensaje: pregunta → informe, riesgo → aviso, foto de guía → escaneo.", esfuerzo: "low" },
];

export const FLUJO = [
  { icono: "👷", titulo: "Persona en obra", texto: "Habla, saca una foto o firma" },
  { icono: "📱", titulo: "Web · WhatsApp · cámara", texto: "React, Kapso, YOLO" },
  { icono: "🗄️", titulo: "Evento en la base", texto: "Supabase Postgres" },
  { icono: "🧠", titulo: "Orquestador", texto: "LangGraph: reparte y junta" },
  { icono: "🤖", titulo: "6 agentes", texto: "Claude + datos de la obra" },
  { icono: "✍️", titulo: "Firma", texto: "El jefe de obra aprueba" },
];

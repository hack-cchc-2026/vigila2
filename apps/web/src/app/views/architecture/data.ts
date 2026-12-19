// Architecture tab: what we use, where it lives, what it does, who owns it.
import type { Estado } from "../modules/data";

export interface Pieza {
  capa: "Agents" | "Datos" | "Canales" | "Vista" | "Entrega";
  tecnologia: string;
  donde: string;
  funcion: string;
  dueno: string;
  estado: Estado;
}

export const PIEZAS: Pieza[] = [
  { capa: "Agents", tecnologia: "Claude (SDK oficial de Anthropic)", donde: "supabase/functions/_shared/infrastructure/model.ts", funcion: "El modelo de todos los agentes: leer una foto o un texto y devolverlo con forma fija, redactar, y decidir qué herramienta consultar.", dueno: "Todos", estado: "demo" },
  { capa: "Agents", tecnologia: "LangGraph.js", donde: "supabase/functions/_shared/modules/case-management/orchestration/graph.ts", funcion: "El grafo de case-management: reparte el evento a los módulos en paralelo, junta todo en una voz y se detiene hasta la firma.", dueno: "Todos", estado: "demo" },
  { capa: "Agents", tecnologia: "Zod · contrato Mission / Result", donde: "supabase/functions/_shared/contracts/mission.ts", funcion: "Lo que case-management pide y lo que cada agente devuelve: summary, data, evidence y humanAction.", dueno: "Todos (PR propio)", estado: "hecho" },
  { capa: "Agents", tecnologia: "Supabase Edge Functions (Deno)", donde: "supabase/functions/<ruta>/index.ts", funcion: "Ocho entradas de transporte. Cada index.ts valida y delega a _shared/modules o integrations.", dueno: "Cada dueño", estado: "demo" },
  { capa: "Datos", tecnologia: "Supabase Postgres", donde: "supabase/migrations/ · seed.sql", funcion: "zones, inventory, requirements, stock_movements, constraints, field_reports, questions, approvals, events y audit_log.", dueno: "Todos (PR propio)", estado: "hecho" },
  { capa: "Datos", tecnologia: "Supabase Realtime", donde: "apps/web/src/shared/site-data.ts", funcion: "El mapa cambia de color solo cuando cambia una zona, llega una pregunta o se firma.", dueno: "Exequiel", estado: "hecho" },
  { capa: "Canales", tecnologia: "WhatsApp con Kapso", donde: "supabase/functions/_shared/integrations/whatsapp/", funcion: "Entra el mensaje de la obra, se clasifica (pregunta, aviso, guía) y se responde. Reporte de las 18:00.", dueno: "Matías", estado: "demo" },
  { capa: "Canales", tecnologia: "Voz del navegador (Web Speech)", donde: "apps/web/src/integrations/voice", funcion: "Mantener el botón, preguntar «¿cómo vamos?» y escuchar la respuesta.", dueno: "Exequiel", estado: "hecho" },
  { capa: "Canales", tecnologia: "YOLO-World en el navegador (ONNX)", donde: "apps/web/src/modules/site-monitoring/cameras · integrations/camera-network", funcion: "La cámara reconoce los materiales del presupuesto en el mismo celular. Las personas salen difuminadas y no se cuentan.", dueno: "Exequiel", estado: "hecho" },
  { capa: "Canales", tecnologia: "Red de cámaras en la WiFi", donde: "apps/web/vite.config.ts · plugins/camera-network.ts", funcion: "Cada celular es un punto del mapa. Desde el notebook se elige un equipo y se enciende su cámara.", dueno: "Exequiel", estado: "hecho" },
  { capa: "Vista", tecnologia: "React + Vite + three.js", donde: "apps/web/src", funcion: "Mapa 2D, mapa 3D, dashboard, módulos, arquitectura y visor del edificio.", dueno: "Exequiel", estado: "hecho" },
  { capa: "Vista", tecnologia: "PWA (manifest + service worker)", donde: "apps/web/public", funcion: "Se instala en el celular como una app y abre en el mapa 3D. Falta probar la instalación en un celular.", dueno: "Exequiel", estado: "demo" },
  { capa: "Entrega", tecnologia: "Vercel + Supabase", donde: "apps/web (raíz del despliegue)", funcion: "La web pública para el jurado y las funciones de los agentes en la nube.", dueno: "Exequiel", estado: "plan" },
];

export interface ParteAgent {
  agente: string;
  dueno: string;
  archivo: string;
  usa: string;
  para: string;
  esfuerzo: "low" | "medium" | "high";
}

export const PARTES: ParteAgent[] = [
  { agente: "case-management", dueno: "Todos", archivo: "_shared/modules/case-management/orchestration/graph.ts", usa: "redactar", para: "Una sola voz para el jefe de obra y la pausa de la firma.", esfuerzo: "low" },
  { agente: "site-monitoring", dueno: "Exequiel", archivo: "_shared/modules/site-monitoring/observe.ts", usa: "extraer", para: "Convertir lo que contó la cámara en «salió un pallet» y armar la pregunta de un toque.", esfuerzo: "low" },
  { agente: "inventory", dueno: "Cristofer", archivo: "_shared/modules/inventory/application/resolve.ts", usa: "conHerramientas", para: "Consultar stock, reservas y guías; el neto y el faltante los calcula el código, no el modelo.", esfuerzo: "medium" },
  { agente: "planning", dueno: "Mauricio", archivo: "_shared/modules/planning/constraints.ts", usa: "conHerramientas", para: "Cruzar el Gantt con las restricciones abiertas y proponer qué frente se puede liberar.", esfuerzo: "medium" },
  { agente: "document-processing", dueno: "Mauricio", archivo: "_shared/modules/document-processing/scan.ts", usa: "extraer (con foto)", para: "Leer guía, vale o factura y devolver la lectura que ya espera la web.", esfuerzo: "low" },
  { agente: "field-reports", dueno: "Matías", archivo: "_shared/modules/case-management/field-reports/receive.ts", usa: "extraer", para: "Pasar una voz o una foto a un aviso: qué, dónde, si hay peligro. Se mira el aviso, no a la persona.", esfuerzo: "low" },
  { agente: "whatsapp", dueno: "Matías", archivo: "_shared/integrations/whatsapp/handler.ts", usa: "extraer", para: "Clasificar el mensaje: pregunta → reporting, riesgo → field-reports, foto de guía → document-processing.", esfuerzo: "low" },
];

export const FLUJO = [
  { icono: "👷", titulo: "Persona en obra", texto: "Habla, saca una foto o firma" },
  { icono: "📱", titulo: "Web · WhatsApp · cámara", texto: "React, Kapso, YOLO" },
  { icono: "🗄️", titulo: "Evento en la base", texto: "Supabase Postgres" },
  { icono: "🧠", titulo: "case-management", texto: "LangGraph: reparte y junta" },
  { icono: "🤖", titulo: "M1–M4", texto: "Claude + datos de la obra" },
  { icono: "✍️", titulo: "Firma", texto: "El jefe de obra aprueba" },
];

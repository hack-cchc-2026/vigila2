// Five business modules, channels, owners, sources and current status.
// Source: REMATCH.md §2 and the live tree under supabase/functions and apps/web.

export type Estado = "hecho" | "demo" | "plan";

export const ESTADOS: Record<Estado, { icono: string; nombre: string; detalle: string; color: string }> = {
  hecho: { icono: "✔", nombre: "Funciona", detalle: "construido y probado", color: "#0aac23" },
  demo: { icono: "◐", nombre: "Demo fija", detalle: "la función responde con un resultado de prueba", color: "#fbb315" },
  plan: { icono: "○", nombre: "Diseñado", detalle: "está en el plan, falta construirlo", color: "#8FA3BC" },
};

export interface Nucleo {
  id: string;
  nombre: string;
  autor: string;
  funcion: string;
  color: string;
  problema: string;
  fuentes: string[];
  funcionalidades: { texto: string; estado: Estado; donde?: string }[];
  limite: string;
}

export const NUCLEOS: Nucleo[] = [
  {
    id: "site-monitoring",
    nombre: "M1 · site-monitoring",
    autor: "Exequiel",
    funcion: "site-monitoring",
    color: "#2DD4BF",
    problema: "El material sale del acopio sin vale y nadie lo registra.",
    fuentes: ["Plano DXF ARQ-01 planta tipo", "Plano DXF ARQ-03 corte", "Cámara del acopio", "Tablas zones, questions, inventory"],
    funcionalidades: [
      { texto: "Mapa 2D dibujado desde el DXF real, en metros", estado: "hecho", donde: "Mapa 2D" },
      { texto: "Corte con semáforo por piso (verde / amarillo / rojo)", estado: "hecho", donde: "Mapa 2D" },
      { texto: "Pregunta del agente con botones de un toque", estado: "hecho", donde: "Mapa 2D" },
      { texto: "Mapa 3D con el agente visible y la red de agentes", estado: "hecho", donde: "Mapa 3D" },
      { texto: "Ficha de zona: paros (HH), restricciones, historial", estado: "hecho", donde: "Mapa 3D → clic en zona" },
      { texto: "Cámara YOLOv8n en el navegador, personas difuminadas", estado: "hecho", donde: "Mapa 3D → 📷" },
      { texto: "Comparar fotos del acopio y detectar salidas", estado: "plan" },
      { texto: "Función site-monitoring con datos reales", estado: "demo" },
    ],
    limite: "Mira, cuenta y pregunta. No cambia el stock oficial ni identifica personas.",
  },
  {
    id: "inventory",
    nombre: "M2 · inventory",
    autor: "Cristofer",
    funcion: "inventory",
    color: "#F59E0B",
    problema: "El faltante se descubre el mismo día en que se necesita.",
    fuentes: ["Presupuesto Obra A: cubicaciones y APU", "Tablas inventory, requirements, stock_movements", "Guías leídas por document-processing"],
    funcionalidades: [
      { texto: "Disponible neto = stock − reservado + recibido con guía", estado: "hecho" },
      { texto: "Proyectar faltantes por fecha (necesidades vs disponible)", estado: "hecho" },
      { texto: "Recepción parcial que baja la brecha", estado: "hecho" },
      { texto: "Pedido de compra en borrador para firmar", estado: "hecho" },
      { texto: "Si falta una cantidad, preguntar a la OT", estado: "hecho" },
    ],
    limite: "Calcula y propone. No compra ni cambia el stock oficial.",
  },
  {
    id: "planning",
    nombre: "M3 · planning",
    autor: "Mauricio",
    funcion: "planning",
    color: "#818CF8",
    problema: "Entre una reunión semanal y la siguiente nadie sigue las restricciones.",
    fuentes: ["Carta Gantt Obra A (corte 15-dic-2027)", "Lookahead de la reunión", "Investigación de terreno"],
    funcionalidades: [
      { texto: "PPC semanal y restricciones por estado", estado: "hecho", donde: "Dashboard" },
      { texto: "Importar lookahead y leer el Gantt", estado: "hecho" },
      { texto: "Fecha requerida = inicio actividad − plazo de entrega", estado: "hecho" },
      { texto: "Seguir con evidencia y escalar si vence", estado: "hecho" },
      { texto: "Planilla de la próxima reunión (2 semanas)", estado: "hecho" },
    ],
    limite: "Registra, recuerda e insiste. No libera faenas.",
  },
  {
    id: "document-processing",
    nombre: "M4 · document-processing",
    autor: "Mauricio · web: Exequiel",
    funcion: "document-processing",
    color: "#E879F9",
    problema: "En terreno nadie llena formularios: la guía en papel se pierde y el material no queda registrado.",
    fuentes: ["Fotos de guías, vales y facturas", "QR de pallets y zonas", "Planos DXF / PDF"],
    funcionalidades: [
      { texto: "Escáner de guía o factura y cruce con el pedido", estado: "hecho", donde: "Mapa 3D → 🧾" },
      { texto: "Lectura de la guía en la función document-processing", estado: "demo" },
      { texto: "QR de materiales: entrada y salida del acopio", estado: "plan" },
      { texto: "Plano → zonas y necesidades; si no está claro, pregunta a la OT", estado: "plan" },
      { texto: "Avance con foto del frente, por piso y partida", estado: "plan" },
    ],
    limite: "Lee y entrega evidencia. No acepta entregas ni las contabiliza.",
  },
  {
    id: "case-management",
    nombre: "M5 · case-management",
    autor: "Todos · avisos: Matías · informes: Exequiel",
    funcion: "case-management",
    color: "#E6EDF6",
    problema: "Cinco alertas sueltas no sirven: hace falta una sola voz y una firma.",
    fuentes: ["Eventos de M1–M4", "Holgura del Gantt", "Tablas constraints, field_reports, approvals"],
    funcionalidades: [
      { texto: "reporting: responde «¿cómo vamos?» con datos de la base", estado: "hecho" },
      { texto: "Llamar solo a los módulos necesarios, en paralelo", estado: "demo" },
      { texto: "Pregunta de site-monitoring crea una pregunta, no una aprobación", estado: "hecho" },
      { texto: "Consolidar y crear la aprobación solo si humanAction es approval", estado: "demo" },
      { texto: "field-reports: aviso demo de error, duda o riesgo", estado: "demo" },
      { texto: "LangGraph con pausa real para la firma", estado: "demo" },
    ],
    limite: "Propone. Comprar, liberar, reasignar o cambiar stock lo firma una persona.",
  },
];

export const EQUIPO: { persona: string; rol: string; colores: string[] }[] = [
  { persona: "Exequiel", rol: "M1 site-monitoring + informes + web", colores: ["#2DD4BF"] },
  { persona: "Cristofer", rol: "M2 inventory", colores: ["#F59E0B"] },
  { persona: "Mauricio", rol: "M3 planning + M4 document-processing", colores: ["#818CF8", "#E879F9"] },
  { persona: "Matías", rol: "M5 avisos + WhatsApp", colores: ["#F87171", "#4ADE80"] },
  { persona: "Diego", rol: "Presentación y demo", colores: ["#F2A623"] },
];

export const FUENTES: { fuente: string; origen: string; contenido: string; usa: string }[] = [
  { fuente: "Obra A · Edificio Mirador Los Aromos", origen: "CChC (ficticia)", contenido: "14 pisos, 108 deptos · presupuesto con cubicaciones y APU · Gantt con ruta crítica y curva S · memorias · 8 planos DXF/PDF", usa: "Todos" },
  { fuente: "Obra B · Condominio Parque Los Boldos", origen: "CChC (ficticia)", contenido: "3 pisos, mismo paquete de documentos", usa: "Probar que no depende de una obra" },
  { fuente: "Bases Hack CChC 2026 v4", origen: "CChC", contenido: "Track 02, rúbrica, las cinco preguntas", usa: "Diseño y pitch" },
  { fuente: "ideas/research/", origen: "Mauricio", contenido: "Contexto, actores, flujos, rutina de terreno, restricciones", usa: "planning, document-processing" },
  { fuente: "ideas/research/field-reports.md", origen: "Matías", contenido: "Aviso por voz o foto, sin señal, cultura justa", usa: "case-management" },
  { fuente: "Presentaciones y diseño", origen: "Diego", contenido: "Disponible neto, una sola voz, costo de esperar, aprobación humana", usa: "inventory, case-management, WhatsApp" },
  { fuente: "Libera · Edge Functions · pizarras", origen: "Exequiel", contenido: "Cámara en el acopio, semáforo por frente, un módulo por regla", usa: "site-monitoring, arquitectura" },
  { fuente: "PDF prevención de errores en obra", origen: "Sin autor en git", contenido: "Aprender de errores de obras anteriores", usa: "avisos (línea futura)" },
  { fuente: "YOLOv8n entrenado en COCO", origen: "Ultralytics · AGPL-3.0", contenido: "Detección de objetos en el navegador (ONNX)", usa: "Cámara de site-monitoring" },
  { fuente: "API de WhatsApp", origen: "Kapso", contenido: "Mensajes de entrada y salida con webhooks firmados", usa: "WhatsApp" },
];

export const AGENTES_MOD = [
  { id: "site-monitoring", nombre: "M1", color: "#2DD4BF" },
  { id: "inventory", nombre: "M2", color: "#F59E0B" },
  { id: "planning", nombre: "M3", color: "#818CF8" },
  { id: "document-processing", nombre: "M4", color: "#E879F9" },
  { id: "case-management", nombre: "M5", color: "#E6EDF6" },
] as const;
export type AgentMod = (typeof AGENTES_MOD)[number]["id"];

/** L = lidera, P = participa. Cobertura de las diez funciones: REMATCH.md §2. */
export const MODULOS: { n: number; nombre: string; comparte: string; rol: Partial<Record<AgentMod, "L" | "P">> }[] = [
  { n: 1, nombre: "Mapa y frentes", comparte: "Zonas y semáforos; saldos, bloqueos y problemas ubicados en el mapa", rol: { "site-monitoring": "L", inventory: "P", planning: "P" } },
  { n: 2, nombre: "Inventario y reservas", comparte: "Disponible por material y zona", rol: { inventory: "L", "site-monitoring": "P" } },
  { n: 3, nombre: "Movimientos y recepciones", comparte: "Salidas probables, guías y vales contra lo pedido", rol: { inventory: "L", "site-monitoring": "P", "document-processing": "P", "case-management": "P" } },
  { n: 4, nombre: "Necesidades y faltantes", comparte: "Cuánto falta y para cuándo", rol: { inventory: "L", planning: "P", "document-processing": "P" } },
  { n: 5, nombre: "Gantt y restricciones", comparte: "Compromisos, fechas, evidencia y holguras", rol: { planning: "L", inventory: "P", "document-processing": "P" } },
  { n: 6, nombre: "Avisos de terreno", comparte: "Error, duda o riesgo derivado al rol adecuado", rol: { "case-management": "L", "site-monitoring": "P", planning: "P" } },
  { n: 7, nombre: "Preguntas y confirmaciones", comparte: "Destino del material; inventory usa la salida confirmada, no la sospecha", rol: { "case-management": "L", "site-monitoring": "P", inventory: "P" } },
  { n: 8, nombre: "Comunicaciones y reportes", comparte: "Reporte del día y respuestas de reporting", rol: { "case-management": "L" } },
  { n: 9, nombre: "Propuestas y aprobaciones", comparte: "Una sola propuesta al jefe de obra", rol: { "case-management": "L", inventory: "P", planning: "P" } },
  { n: 10, nombre: "Casos, evidencia y auditoría", comparte: "Qué se propuso, con qué evidencia y por qué", rol: { "case-management": "L", "site-monitoring": "P", inventory: "P", planning: "P", "document-processing": "P" } },
];

export const POR_ACORDAR = [
  "WhatsApp todavía deriva avisos y fotos de guía de forma incompleta.",
  "site-monitoring responde una demo fija; falta comparar fotos y emitir outbound_movement_detected.",
  "document-processing responde una demo fija; falta QR, planos y avance con foto.",
  "Responder y firmar en vivo desde la web (hoy solo en la demo).",
];

// Los 5 núcleos (agentes) + orquestador: autor, fuentes y funcionalidades con su estado real.
// Fuente: ideas/plan-maestro.md §3-§4 y lo que hay en supabase/functions y apps/web.
// Mantener al día: si algo pasa de "demo" a "hecho", se cambia aquí.

export type Estado = "hecho" | "demo" | "plan";

export const ESTADOS: Record<Estado, { icono: string; nombre: string; detalle: string; color: string }> = {
  hecho: { icono: "✔", nombre: "Funciona", detalle: "construido y probado", color: "#0aac23" },
  demo: { icono: "◐", nombre: "Demo fija", detalle: "la función responde con un resultado de prueba", color: "#fbb315" },
  plan: { icono: "○", nombre: "Diseñado", detalle: "está en el plan maestro, falta construirlo", color: "#8FA3BC" },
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
    id: "vigia",
    nombre: "Vigía · mapa 2D/3D y cámara",
    autor: "Exequiel",
    funcion: "vigia + apps/web",
    color: "#2DD4BF",
    problema: "El material sale del acopio sin vale y nadie lo registra.",
    fuentes: ["Plano DXF ARQ-01 planta tipo", "Plano DXF ARQ-03 corte", "Cámara del acopio", "Tablas zonas, preguntas, inventario", "Historia de Libera (9 pasos)"],
    funcionalidades: [
      { texto: "Mapa 2D dibujado desde el DXF real, en metros", estado: "hecho", donde: "Mapa 2D" },
      { texto: "Corte con semáforo por piso (verde / amarillo / rojo)", estado: "hecho", donde: "Mapa 2D" },
      { texto: "Pregunta del agente con botones de un toque", estado: "hecho", donde: "Mapa 2D" },
      { texto: "Mapa 3D con el agente visible y la red de agentes", estado: "hecho", donde: "Mapa 3D" },
      { texto: "Ficha de zona: paros (HH), restricciones, historial", estado: "hecho", donde: "Mapa 3D → clic en zona" },
      { texto: "Cámara YOLOv8n en el navegador, personas difuminadas", estado: "hecho", donde: "Mapa 3D → 📷" },
      { texto: "Comparar fotos del acopio y detectar salidas", estado: "plan" },
      { texto: "Función vigia con datos reales", estado: "demo" },
    ],
    limite: "Mira, cuenta y pregunta. No cambia el stock oficial ni identifica personas.",
  },
  {
    id: "bodega",
    nombre: "Bodega",
    autor: "Cristofer",
    funcion: "bodega",
    color: "#F59E0B",
    problema: "El faltante se descubre el mismo día en que se necesita.",
    fuentes: ["Presupuesto Obra A: cubicaciones y APU", "Tablas inventario, necesidades, movimientos", "Guías escaneadas por Canal"],
    funcionalidades: [
      { texto: "Disponible neto = stock − reservado + recibido con guía", estado: "demo" },
      { texto: "Proyectar faltantes por fecha (necesidades vs disponible)", estado: "demo" },
      { texto: "Recepción parcial que baja la brecha", estado: "plan" },
      { texto: "Pedido de compra en borrador para firmar", estado: "plan" },
      { texto: "Si falta una cantidad, preguntar a la OT", estado: "plan" },
    ],
    limite: "Calcula y avisa. No emite órdenes de compra.",
  },
  {
    id: "restricciones",
    nombre: "Restricciones",
    autor: "Mauricio",
    funcion: "restricciones",
    color: "#818CF8",
    problema: "Entre una reunión semanal y la siguiente nadie sigue las restricciones.",
    fuentes: ["Carta Gantt Obra A (corte 15-dic-2027)", "Lookahead de la reunión (Excel o audio)", "Investigación vigila2-example"],
    funcionalidades: [
      { texto: "PPC semanal y restricciones por estado", estado: "hecho", donde: "Dashboard" },
      { texto: "Importar lookahead y leer el Gantt", estado: "demo" },
      { texto: "Fecha requerida = inicio actividad − plazo de entrega", estado: "plan" },
      { texto: "Seguir con evidencia y escalar si vence", estado: "plan" },
      { texto: "Planilla de la próxima reunión (2 semanas)", estado: "plan" },
    ],
    limite: "Registra, recuerda e insiste. No libera faenas.",
  },
  {
    id: "aviso",
    nombre: "Aviso a tiempo",
    autor: "Matías",
    funcion: "aviso",
    color: "#F87171",
    problema: "Quien ve un error o un riesgo calla para no atrasarse.",
    fuentes: ["Voz o foto del terreno", "Tabla avisos", "PDF prevención de errores en obra"],
    funcionalidades: [
      { texto: "Recibir error, duda o riesgo por voz o foto (< 30 s)", estado: "demo" },
      { texto: "Solo 3 preguntas: qué, dónde, hay peligro", estado: "plan" },
      { texto: "Enrutar al rol con cultura justa", estado: "plan" },
      { texto: "Recordar avisos abiertos al cierre", estado: "plan" },
    ],
    limite: "Recibe, ordena y enruta. No detiene trabajos ni sanciona.",
  },
  {
    id: "canal",
    nombre: "Canal de terreno · escaneo + WhatsApp",
    autor: "Diego",
    funcion: "canal",
    color: "#4ADE80",
    problema: "En terreno nadie instala apps nuevas ni llena formularios.",
    fuentes: ["Fotos de guías, vales y QR", "WhatsApp vía Kapso", "Planos DXF / PDF"],
    funcionalidades: [
      { texto: "Escáner de guía o factura y cruce con el pedido", estado: "hecho", donde: "Mapa 3D → 🧾" },
      { texto: "WhatsApp «¿cómo vamos?» e informe del día", estado: "hecho", donde: "Dashboard (simulado)" },
      { texto: "Notas de voz transcritas y respondidas", estado: "hecho", donde: "Mapa 3D y Dashboard" },
      { texto: "Lectura real de la guía en la función canal", estado: "demo" },
      { texto: "Webhook de Kapso y reporte de las 18:00", estado: "plan" },
      { texto: "QR de materiales y avance con foto", estado: "plan" },
    ],
    limite: "Lee, transcribe y envía. No da por recibido sin guía o bodega.",
  },
  {
    id: "orquestador",
    nombre: "Orquestador + informe",
    autor: "Todo el equipo · informe: Exequiel",
    funcion: "orquestador · informe",
    color: "#E6EDF6",
    problema: "Cinco alertas sueltas no sirven: hace falta una sola voz y una firma.",
    fuentes: ["Eventos de los cinco agentes", "Holgura del Gantt", "Tablas restricciones, avisos, aprobaciones"],
    funcionalidades: [
      { texto: "informe: responde «¿cómo vamos?» con datos de la base", estado: "hecho" },
      { texto: "Llamar solo a los agentes necesarios, en paralelo", estado: "demo" },
      { texto: "Consolidar y crear la aprobación", estado: "demo" },
      { texto: "LangGraph con pausa real para la firma", estado: "plan" },
      { texto: "Costo de esperar vs reasignar cuadrilla", estado: "plan" },
    ],
    limite: "Propone. Comprar, liberar, reasignar o cambiar stock lo firma una persona.",
  },
];

export const FUENTES: { fuente: string; origen: string; contenido: string; usa: string }[] = [
  { fuente: "Obra A · Edificio Mirador Los Aromos", origen: "CChC (ficticia)", contenido: "14 pisos, 108 deptos · presupuesto con cubicaciones y APU · Gantt con ruta crítica y curva S · memorias · 8 planos DXF/PDF", usa: "Todos" },
  { fuente: "Obra B · Condominio Parque Los Boldos", origen: "CChC (ficticia)", contenido: "3 pisos, mismo paquete de documentos", usa: "Probar que no depende de una obra" },
  { fuente: "Bases Hack CChC 2026 v4", origen: "CChC", contenido: "Track 02, rúbrica, las cinco preguntas", usa: "Diseño y pitch" },
  { fuente: "vigila2-example/", origen: "Mauricio", contenido: "Contexto, actores, flujos, rutina de terreno, restricciones", usa: "Restricciones, Canal" },
  { fuente: "aviso-a-tiempo-en-obra.md", origen: "Matías", contenido: "Aviso por voz o foto, sin señal, cultura justa", usa: "Aviso" },
  { fuente: "Sistema multiagente · Obra Continua · agentes-de-obra", origen: "Diego", contenido: "Disponible neto, una sola voz, costo de esperar, aprobación humana", usa: "Bodega, Orquestador, Canal" },
  { fuente: "Libera · Edge Functions · pizarras", origen: "Exequiel", contenido: "Cámara en el acopio, semáforo por frente, un agente por función", usa: "Vigía, arquitectura" },
  { fuente: "PDF prevención de errores en obra", origen: "Sin autor en git", contenido: "Aprender de errores de obras anteriores", usa: "Aviso (línea futura)" },
  { fuente: "YOLOv8n entrenado en COCO", origen: "Ultralytics · AGPL-3.0", contenido: "Detección de objetos en el navegador (ONNX)", usa: "Cámara del Vigía" },
  { fuente: "API de WhatsApp", origen: "Kapso", contenido: "Mensajes de entrada y salida con webhooks firmados", usa: "Canal" },
];

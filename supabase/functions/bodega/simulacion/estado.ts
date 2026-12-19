// Solo tipos: el visor de Vite no importa el servidor ni las credenciales de la obra.
export type Fase =
  | "lista"
  | "revision"
  | "descarga"
  | "salida"
  | "pedido"
  | "despacho"
  | "parcial"
  | "cubierta"
  | "rechazada";

export type Accion =
  | { tipo: "iniciar"; reserva: number }
  | { tipo: "confirmar" | "recibir"; cantidad: number }
  | { tipo: "descartar" | "aprobar" | "rechazar" | "pausar" | "reanudar" | "reiniciar" };

export type EstadoSimulado = {
  version: string;
  fase: Fase;
  pausada: boolean;
  stock: number;
  reservado: number;
  disponible: number;
  necesita: number;
  faltan: number;
  observada: number;
  whatsapp?: "activo" | "enviando" | "pendiente" | "error";
  borrador: number | null;
  porRecibir: number;
  historial: { texto: string; disponible: number; faltan: number }[];
  evidencia: string[];
};

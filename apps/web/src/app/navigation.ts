// Single source of truth for the app views shown in the sidebar.
// Modules follow PLANNING.md §2.1: M2 inventory, M3 planning, M5 case-management.
// Every view has its own ?view= URL so the MVP screens (twin, operations, God mode)
// can be opened side by side on different monitors (odd/tasks/agent-mvp.md §5).
import type { LucideIcon } from "lucide-react";
import { STEPS } from "../demo/scenarios/libera";
import {
  Box, Bot, CalendarRange, FlaskConical, FolderKanban, LayoutDashboard, Map, Warehouse,
} from "lucide-react";

export type ViewId = "dashboard" | "2d" | "3d" | "cases" | "inventory" | "planning" | "operations" | "simulation";
export type NavSection = "general" | "modules" | "agents" | "simulation";
export type ModuleId = "M2" | "M3" | "M5";

export interface NavItem {
  id: ViewId;
  label: string;
  /** Short description for the tooltip and the collapsed sidebar. */
  hint: string;
  icon: LucideIcon;
  section: NavSection;
  module?: ModuleId;
}

export const SECTIONS: { id: NavSection; label: string }[] = [
  { id: "general", label: "General" },
  { id: "modules", label: "Módulos" },
  { id: "agents", label: "Sistema agéntico" },
  { id: "simulation", label: "Simulación" },
];

export const NAV: NavItem[] = [
  { id: "dashboard", label: "Dashboard", hint: "Indicadores de la semana y WhatsApp de la obra", icon: LayoutDashboard, section: "general" },
  { id: "2d", label: "Mapa 2D", hint: "Planta de la Obra A con preguntas y firmas", icon: Map, section: "general" },
  { id: "3d", label: "Gemelo digital 3D", hint: "Faena en 3D: zonas, alertas y propuestas", icon: Box, section: "general" },
  { id: "cases", label: "Gestión de casos", hint: "Casos, preguntas, propuestas y firmas", icon: FolderKanban, section: "modules", module: "M5" },
  { id: "inventory", label: "Inventario", hint: "Stock, reservas, movimientos y faltantes", icon: Warehouse, section: "modules", module: "M2" },
  { id: "planning", label: "Planificación", hint: "Restricciones, paros, programa y holguras", icon: CalendarRange, section: "modules", module: "M3" },
  { id: "operations", label: "Centro de operaciones", hint: "Agentes, misiones, herramientas y consumo", icon: Bot, section: "agents" },
  { id: "simulation", label: "Modo Dios", hint: "Escenario simulado: tiempo y acontecimientos", icon: FlaskConical, section: "simulation" },
];

export const DEFAULT_VIEW: ViewId = "2d";

/** Retired and unknown views fall back to the 2D map (AGENTS.md). */
export function viewFromSearch(search: string): ViewId {
  const view = new URLSearchParams(search).get("view");
  return NAV.find((item) => item.id === view)?.id ?? DEFAULT_VIEW;
}

export function stepFromSearch(search: string): number {
  const step = Number(new URLSearchParams(search).get("step3d"));
  return Number.isInteger(step) && step >= 1 && step <= STEPS.length ? step - 1 : 0;
}

/** Link to a view that keeps the other query parameters (zone, step3d, inventory…). */
export function hrefFor(view: ViewId, search: string): string {
  const params = new URLSearchParams(search);
  params.set("view", view);
  return `?${params}`;
}

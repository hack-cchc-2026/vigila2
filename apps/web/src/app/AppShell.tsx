// Global layout: daisyUI drawer with the sidebar (always visible on large screens,
// overlay on phones) and the active view on the right.
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { Menu, PanelLeftClose, PanelLeftOpen, Presentation, X } from "lucide-react";
import { NAV, SECTIONS, hrefFor, type ViewId } from "./navigation";
import "./shell.css";

const COLLAPSED_KEY = "vigila2.sidebar.collapsed";
const DRAWER_ID = "shell-drawer";

type Props = {
  view: ViewId;
  onNavigate: (view: ViewId) => void;
  /** Items waiting for a person, per view. */
  waiting: Partial<Record<ViewId, number>>;
  children: ReactNode;
};

export function AppShell({ view, onNavigate, waiting, children }: Props) {
  const [open, setOpen] = useState(false); // phone overlay
  const [collapsed, setCollapsed] = useState(() => readCollapsed());
  const current = NAV.find((item) => item.id === view) ?? NAV[0];

  useEffect(() => {
    try { localStorage.setItem(COLLAPSED_KEY, collapsed ? "1" : "0"); } catch { /* private mode */ }
  }, [collapsed]);

  const menuButton = useRef<HTMLButtonElement>(null);
  const nav = useRef<HTMLElement>(null);

  // Phone overlay: focus moves into the menu, the page behind is inert, and focus comes back on close.
  useEffect(() => {
    if (!open) return;
    const button = menuButton.current;
    const desktop = matchMedia("(min-width: 1024px)");
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault(); // the 3D twin also listens to Escape
      setOpen(false);
    };
    const onResize = () => { if (desktop.matches) setOpen(false); };
    nav.current?.querySelector<HTMLElement>('[aria-current="page"]')?.focus();
    addEventListener("keydown", onKey, true);
    desktop.addEventListener("change", onResize);
    return () => {
      removeEventListener("keydown", onKey, true);
      desktop.removeEventListener("change", onResize);
      // wait until the page is no longer inert
      requestAnimationFrame(() => button?.focus());
    };
  }, [open]);

  const go = (e: MouseEvent<HTMLAnchorElement>, id: ViewId) => {
    // Ctrl/Cmd/Shift or middle click: let the browser open the view in another window (another monitor).
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    setOpen(false);
    onNavigate(id);
  };

  const narrow = collapsed ? "lg:hidden" : "";
  const anyWaiting = Object.values(waiting).some(Boolean);

  return (
    <div className="shell dui-drawer lg:dui-drawer-open">
      <input id={DRAWER_ID} type="checkbox" className="dui-drawer-toggle" tabIndex={-1} aria-hidden="true" checked={open} onChange={(e) => setOpen(e.target.checked)} />

      <div className="dui-drawer-content shell-content" inert={open}>
        <header className="shell-top dui-navbar gap-2 border-b border-base-300 bg-base-100 px-3 lg:hidden">
          <button ref={menuButton} className="dui-btn dui-btn-square dui-btn-ghost" onClick={() => setOpen(true)}
            aria-label="Abrir menú" aria-description={anyWaiting ? "Hay pendientes" : undefined} aria-expanded={open} aria-controls="shell-nav">
            <Menu />
            {anyWaiting && <span className="shell-dot dui-status dui-status-warning" aria-hidden="true" />}
          </button>
          <b className="text-primary">Vigila2</b>
          <span className="truncate text-sm">· {current.label}</span>
        </header>
        {children}
      </div>

      <div className="dui-drawer-side z-50">
        <label htmlFor={DRAWER_ID} aria-label="Cerrar menú" className="dui-drawer-overlay" />
        <nav
          id="shell-nav"
          ref={nav}
          aria-label="Vistas de Vigila2"
          className={`shell-nav flex min-h-full w-64 flex-col border-r border-base-300 bg-base-100 ${collapsed ? "lg:w-16" : ""}`}
        >
          <div className={`flex items-center gap-2 px-4 pt-4 pb-2 ${collapsed ? "lg:flex-col lg:px-2" : ""}`}>
            <span className="shell-logo" aria-hidden="true">V2</span>
            <div className={`min-w-0 flex-1 leading-tight ${narrow}`}>
              <b className="block text-base text-primary">Vigila2</b>
              <span className="block truncate text-xs text-base-content/70">Obra A · agentes para la obra</span>
            </div>
            <button className="dui-btn dui-btn-ghost dui-btn-square lg:hidden" onClick={() => setOpen(false)} aria-label="Cerrar menú"><X /></button>
            <button
              className="dui-btn dui-btn-ghost dui-btn-sm dui-btn-square hidden lg:inline-flex"
              onClick={() => setCollapsed(!collapsed)}
              aria-label={collapsed ? "Expandir menú" : "Contraer menú"}
              aria-expanded={!collapsed}
              title={collapsed ? "Expandir menú" : "Contraer menú"}
            >
              {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
            </button>
          </div>

          <ul className={`dui-menu w-full grow gap-0.5 ${collapsed ? "lg:px-2" : ""}`}>
            {SECTIONS.map((section) => (
              <SectionItems key={section.id} title={section.label} collapsed={collapsed}>
                {NAV.filter((item) => item.section === section.id).map((item) => {
                  const Icon = item.icon;
                  const active = item.id === view;
                  const count = waiting[item.id] ?? 0;
                  const countText = count === 1 ? "1 pendiente" : `${count} pendientes`;
                  return (
                    <li key={item.id}>
                      <a
                        href={hrefFor(item.id, location.search)}
                        data-view={item.id}
                        aria-current={active ? "page" : undefined}
                        aria-label={collapsed ? `${item.label}${count ? `, ${countText}` : ""}` : undefined}
                        title={item.hint}
                        className={`shell-link ${active ? "dui-menu-active" : ""} ${collapsed ? "lg:justify-center" : ""}`}
                        onClick={(e) => go(e, item.id)}
                      >
                        <Icon />
                        <span className={`flex-1 ${narrow}`}>{item.label}</span>
                        {count > 0 && <span className={`dui-badge dui-badge-xs dui-badge-warning ${narrow}`} title={countText}>{count}<span className="sr-only"> {count === 1 ? "pendiente" : "pendientes"}</span></span>}
                        {count > 0 && collapsed && <span className="shell-dot dui-status dui-status-warning hidden lg:inline-block" aria-hidden="true" />}
                        {item.module && <span className={`dui-badge dui-badge-xs ${active ? "dui-badge-neutral" : "dui-badge-ghost"} ${narrow}`}>{item.module}</span>}
                      </a>
                    </li>
                  );
                })}
              </SectionItems>
            ))}
          </ul>

          <a className="dui-btn dui-btn-secondary dui-btn-sm mx-3 mb-3" href="/pitch/index.html" target="_blank" rel="noreferrer" title="Presentación de Vigila2">
            <Presentation size={16} aria-hidden="true" />
            <span className={narrow}>Presentación</span>
          </a>

          <p className={`px-4 pb-4 text-xs text-base-content/60 ${narrow}`}>
            Ctrl + clic abre una vista en otra ventana.
          </p>
        </nav>
      </div>
    </div>
  );
}

function SectionItems({ title, collapsed, children }: { title: string; collapsed: boolean; children: ReactNode }) {
  return (
    <>
      <li className="dui-menu-title mt-2 text-[11px] uppercase tracking-wider">
        <span className={collapsed ? "lg:hidden" : ""}>{title}</span>
        {collapsed && <span className="shell-sep hidden lg:block" aria-hidden="true" />}
      </li>
      {children}
    </>
  );
}

function readCollapsed() {
  try { return localStorage.getItem(COLLAPSED_KEY) === "1"; } catch { return false; }
}

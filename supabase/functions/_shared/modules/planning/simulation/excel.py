"""Arma el Excel de obra a partir de la simulación del agente Restricciones.

Uso (desde la raíz del repo):
    uv run --with openpyxl python3 -I supabase/functions/_shared/modules/planning/simulation/excel.py \
        <masivo>/simulacion.json salida.xlsx [--realista <realista>/simulacion.json]

Todos los datos son ficticios (Obra A, Hack CChC 2026). Las fórmulas del Dashboard
se calculan al abrir el archivo (fullCalcOnLoad).
"""

import json
import sys
from datetime import date

from openpyxl import Workbook
from openpyxl.chart import BarChart, LineChart, Reference
from openpyxl.comments import Comment
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter
from openpyxl.workbook.properties import CalcProperties

FUENTE = "Arial"
AZUL = "1F3A5F"
F_TITULO = Font(name=FUENTE, size=14, bold=True, color=AZUL)
F_SUB = Font(name=FUENTE, size=10, italic=True, color="555555")
F_CAB = Font(name=FUENTE, size=10, bold=True, color="FFFFFF")
F_NORMAL = Font(name=FUENTE, size=10)
F_NEGRITA = Font(name=FUENTE, size=10, bold=True)
F_INPUT = Font(name=FUENTE, size=10, color="0000FF")
R_CAB = PatternFill("solid", fgColor=AZUL)
R_KPI = PatternFill("solid", fgColor="EAF1F8")
FECHA = "dd-mm-yyyy"
PCT = "0.0%"
AVISO = "DOCUMENTO FICTICIO · simulación para el Hack CChC 2026 · no son datos de una obra real"


def fecha(v):
    return date.fromisoformat(v) if isinstance(v, str) and len(v) == 10 and v[4] == "-" else v


def si_no(v):
    return None if v is None else ("Sí" if v else "No")


def pct(v):
    return None if v is None else v / 100


# Columnas: (encabezado, clave o función, formato, ancho)
COLUMNAS = {
    "Gantt": [
        ("ID", "id", None, 6), ("EDT", "edt", None, 8), ("Actividad", "nombre", None, 52), ("Dur. (dh)", "duracion", None, 9),
        ("Predecesoras", "predecesoras", None, 16), ("Inicio base", "inicio", FECHA, 12), ("Fin base", "fin", FECHA, 12),
        ("Holgura (dh)", "holgura", None, 11), ("Crítica", lambda r: si_no(r["critica"]), None, 8),
        ("Inicio simulado", "inicio_sim", FECHA, 14), ("Fin simulado", "fin_sim", FECHA, 13), ("Atraso (dh)", "atraso_dh", None, 10),
    ],
    "Restricciones": [
        ("ID", "id", None, 9), ("EDT", "actividad", None, 8), ("Actividad", "nombre", None, 38), ("Tipo", "tipo", None, 15),
        ("Origen", "origen", None, 12), ("Descripción", "descripcion", None, 70), ("Responsable (rol)", "responsable", None, 16),
        ("Zona", "zona", None, 9), ("Escenario", "escenario", None, 13), ("Creada", "creado", FECHA, 11),
        ("Fecha requerida", "required_on", FECHA, 14), ("En riesgo desde", "en_riesgo_desde", FECHA, 14),
        ("Liberada", "liberada", FECHA, 11), ("Aprobación", "aprobacion", None, 10), ("Estado final", "estado", None, 11),
        ("N° evidencias", "evidencias", None, 11), ("Vencida (Vigila2)", lambda r: si_no(r["vencida_auto"]), None, 14),
        ("Liberaría (manual)", "libera_manual", FECHA, 15), ("Vencida (manual)", lambda r: si_no(r["vencida_manual"]), None, 14),
        ("Atraso Vigila2 (dh)", "atraso_auto", None, 12), ("Atraso manual (dh)", "atraso_manual", None, 12),
    ],
    "Reuniones": [
        ("Semana", "semana", None, 8), ("Fecha", "fecha", FECHA, 11), ("Escenario", "escenario", None, 13),
        ("Actividades en ventana", "actividades", None, 12), ("Actividades listas", "listas", None, 11),
        ("Compromisos", "compromisos", None, 12), ("Inválidos", "invalidos", None, 10), ("Restricciones creadas", "creadas", None, 12),
        ("Pendientes", "pendientes", None, 11), ("En riesgo", "enRiesgo", None, 10), ("Vencidas", "vencidas", None, 10),
        ("Escaladas", "escaladas", None, 10),
    ],
    "Inventario": [
        ("EDT", "actividad", None, 8), ("Actividad", "nombre", None, 40), ("Material", "material", None, 24), ("Unidad", "unidad", None, 7),
        ("Necesita", "necesita", None, 10), ("Stock", "stock", None, 9), ("Reservado", "reservado", None, 10),
        ("Faltante inicial", "faltante_inicial", None, 10), ("Desviado sin vale", "desviado", None, 10), ("Plazo (dh)", "plazo_dh", None, 9),
        ("Atraso proveedor (dh)", "atraso_proveedor_dh", None, 11), ("Entrega parcial", lambda r: si_no(r["parcial"]), None, 9),
        ("Revisada", lambda r: fecha(r["revisada"]) if r["revisada"] not in ("previa", "agendada") else r["revisada"], FECHA, 11),
        ("Recibido (faltante)", "recibido", None, 10), ("Completa", "completa", FECHA, 11), ("Fecha necesidad", "fecha", FECHA, 12),
        ("Escenario", "escenario", None, 13),
    ],
    "Movimientos": [
        ("ID", "id", None, 11), ("Fecha", "fecha", FECHA, 11), ("Tipo", "tipo", None, 9), ("Material", "material", None, 24),
        ("Cantidad", "cantidad", None, 9), ("Unidad", "unidad", None, 7), ("EDT", "actividad", None, 8), ("Zona", "zona", None, 9),
        ("Documento", "documento", None, 13), ("Registrado", lambda r: si_no(r["registrado"]), None, 10),
    ],
    "Evidencias": [
        ("ID", "id", None, 9), ("Fecha", "fecha", FECHA, 11), ("Tipo", "tipo", None, 12), ("Documento", "documento", None, 16),
        ("EDT", "actividad", None, 8), ("Restricción", "restriccion", None, 11), ("Suficiente", lambda r: si_no(r["suficiente"]), None, 10),
    ],
    "Comunicaciones": [
        ("ID", "id", None, 10), ("Fecha", "fecha", FECHA, 11), ("Canal", "canal", None, 10), ("Rol", "rol", None, 16),
        ("Tipo", "tipo", None, 12), ("Texto", "texto", None, 110),
    ],
    "Aprobaciones": [
        ("ID", "id", None, 9), ("Pedida", "fecha", FECHA, 11), ("Decidida", "decidido", FECHA, 11), ("Decisión", "decision", None, 11),
        ("Ronda", "ronda", None, 7), ("Restricciones", lambda r: ", ".join(r["restricciones"]), None, 30), ("Propuesta", "resumen", None, 100),
    ],
    "Comparación": [
        ("Semana", "semana", None, 8), ("Lunes", "lunes", FECHA, 11), ("Escenario", "escenario", None, 13),
        ("Restricciones con fecha", "requeridas", None, 12), ("PCR Vigila2", lambda r: pct(r["pcrAuto"]), PCT, 11),
        ("PCR manual", lambda r: pct(r["pcrManual"]), PCT, 11), ("Vencidas Vigila2", "vencidasAuto", None, 11),
        ("Vencidas manual", "vencidasManual", None, 11), ("Detención Vigila2 (dh, por actividad)", "detencionAuto", None, 13),
        ("Detención manual (dh, por actividad)", "detencionManual", None, 13), ("Actividades que parten", "actividades", None, 12),
        ("PPC Vigila2", lambda r: pct(r["ppcAuto"]), PCT, 11), ("PPC manual", lambda r: pct(r["ppcManual"]), PCT, 11),
    ],
}


def cabecera(ws, fila, titulos, col=1):
    for c, t in enumerate(titulos, col):
        cell = ws.cell(fila, c, t)
        cell.font, cell.fill = F_CAB, R_CAB
        cell.alignment = Alignment(wrap_text=True, vertical="center")
    ws.row_dimensions[fila].height = 30


def tabla(wb, nombre, filas, titulo):
    ws = wb.create_sheet(nombre)
    ws["A1"], ws["A1"].font = titulo, F_TITULO
    ws["A2"], ws["A2"].font = AVISO, F_SUB
    cols = COLUMNAS[nombre]
    cabecera(ws, 4, [c[0] for c in cols])
    for i, r in enumerate(filas, 5):
        for j, (_, clave, formato, _) in enumerate(cols, 1):
            v = clave(r) if callable(clave) else r.get(clave)
            cell = ws.cell(i, j, fecha(v) if formato == FECHA else v)
            cell.font = F_NORMAL
            if formato:
                cell.number_format = formato
    for j, c in enumerate(cols, 1):
        ws.column_dimensions[get_column_letter(j)].width = c[3]
    ws.freeze_panes = "B5"
    if filas:
        ws.auto_filter.ref = f"A4:{get_column_letter(len(cols))}{len(filas) + 4}"
    return ws


def rango(ws_nombre, col_titulo, n):
    """Rango absoluto de una columna de una hoja de datos (fila 5 a 4+n)."""
    j = [c[0] for c in COLUMNAS[ws_nombre]].index(col_titulo) + 1
    l = get_column_letter(j)
    return f"'{ws_nombre}'!${l}$5:${l}${n + 4}" if " " in ws_nombre else f"{ws_nombre}!${l}$5:${l}${n + 4}"


def dashboard(wb, d, realista):
    ws = wb.create_sheet("Dashboard", 0)
    c = d["parametros"]["config"]
    ws["A1"], ws["A1"].font = "Vigila2 · Agent Restricciones · simulación masiva de la Obra A", F_TITULO
    ws["A2"], ws["A2"].font = AVISO, F_SUB
    ws["A3"] = f"Semilla {c['semilla']} · {c['semanas']} semanas ({c['desde']} a {c['hasta']}) · ver hoja Parámetros"
    ws["A3"].font = F_SUB
    nR = len(d["restricciones"])
    R = lambda t: rango("Restricciones", t, nR)

    ws["A5"], ws["A5"].font = "Indicadores del agente (fórmulas sobre la hoja Restricciones)", F_NEGRITA
    kpis = [
        ("Restricciones registradas", f"=COUNTA({R('ID')})", None),
        ("Liberadas con firma", f'=COUNTIF({R("Estado final")},"liberada")', None),
        ("Abiertas al cierre", f'=COUNTIF({R("Estado final")},"abierta")+COUNTIF({R("Estado final")},"en_riesgo")', None),
        ("Pasaron por «en riesgo»", f"=COUNT({R('En riesgo desde')})", None),
        ("PCR Vigila2 (liberadas a tiempo)", f'=IFERROR(COUNTIF({R("Vencida (Vigila2)")},"No")/COUNTA({R("Vencida (Vigila2)")}),"")', PCT),
        ("PCR manual (modelo)", f'=IFERROR(COUNTIF({R("Vencida (manual)")},"No")/COUNTA({R("Vencida (manual)")}),"")', PCT),
        ("Días-restricción de atraso Vigila2", f"=SUM({R('Atraso Vigila2 (dh)')})", "#,##0"),
        ("Días-restricción de atraso manual", f"=SUM({R('Atraso manual (dh)')})", "#,##0"),
    ]
    for i, (t, f, fmt) in enumerate(kpis, 6):
        ws.cell(i, 1, t).font = F_NORMAL
        cell = ws.cell(i, 2, f)
        cell.font, cell.fill = F_NEGRITA, R_KPI
        if fmt:
            cell.number_format = fmt

    ws["A17"], ws["A17"].font = "Restricciones por tipo", F_NEGRITA
    cabecera(ws, 18, ["Tipo", "Total", "Liberadas", "Vencidas (Vigila2)", "Vencidas (manual)"])
    tipos = list(d["parametros"]["distribucionTipos"].keys())
    for i, t in enumerate(tipos, 19):
        ws.cell(i, 1, t).font = F_NORMAL
        ws.cell(i, 2, f'=COUNTIF({R("Tipo")},A{i})')
        ws.cell(i, 3, f'=COUNTIFS({R("Tipo")},A{i},{R("Estado final")},"liberada")')
        ws.cell(i, 4, f'=COUNTIFS({R("Tipo")},A{i},{R("Vencida (Vigila2)")},"Sí")')
        ws.cell(i, 5, f'=COUNTIFS({R("Tipo")},A{i},{R("Vencida (manual)")},"Sí")')
    fin_tipos = 18 + len(tipos)
    ws.cell(fin_tipos + 1, 1, "Total").font = F_NEGRITA
    for j in range(2, 6):
        l = get_column_letter(j)
        ws.cell(fin_tipos + 1, j, f"=SUM({l}19:{l}{fin_tipos})").font = F_NEGRITA

    ws["G5"], ws["G5"].font = "Volumen simulado", F_NEGRITA
    for i, (k, v) in enumerate(d["volumen"].items(), 6):
        ws.cell(i, 7, k).font = F_NORMAL
        ws.cell(i, 8, v).number_format = "#,##0"

    ws["G18"], ws["G18"].font = "Validación del agente", F_NEGRITA
    for i, ch in enumerate(d["validacion"]["checks"], 19):
        ws.cell(i, 7, ch["regla"]).font = F_NORMAL
        ws.cell(i, 8, "OK" if ch["ok"] else f"FALLA ({ch['valor']})").font = F_NEGRITA

    t = d["comparacion"]["total"]
    ws["G27"], ws["G27"].font = "Manual vs Vigila2 (modelo experimental, no medición)", F_NEGRITA
    cabecera(ws, 28, ["Indicador", "Manual", "Vigila2"], col=7)
    filas = [
        ("PPC simulado", pct(t["ppcManual"]), pct(t["ppcAuto"]), PCT),
        ("Días de detención (por actividad)", t["detencionManual"], t["detencionAuto"], "#,##0"),
        ("Anticipación media del aviso (dh)", t["anticipacionManual"], t["anticipacionAuto"], "0.0"),
        ("Restricciones vencidas", t["vencidasManual"], t["vencidasAuto"], "#,##0"),
        ("Cierre medio de avisos (dh)", t["cierreAvisoManual"], t["cierreAvisoAuto"], "0.0"),
    ]
    for i, (n, a, b, fmt) in enumerate(filas, 29):
        ws.cell(i, 7, n).font = F_NORMAL
        for j, v in ((8, a), (9, b)):
            cell = ws.cell(i, j, v)
            cell.number_format = fmt
    ws.cell(29, 7).comment = Comment("Calculado por el simulador (resultados.ts). Supuestos en la hoja Parámetros.", "Vigila2")

    if realista:
        ws["G36"], ws["G36"].font = "Perfiles de volumen (ver hoja Perfiles)", F_NEGRITA

    # Gráficos desde la hoja Comparación
    comp = wb["Comparación"]
    n = len(d["comparacion"]["semanas"])
    linea = LineChart()
    linea.title = "PCR semanal: Vigila2 vs manual (modelo)"
    linea.y_axis.title, linea.x_axis.title = "PCR", "Semana"
    linea.y_axis.number_format = "0%"
    linea.add_data(Reference(comp, min_col=5, max_col=6, min_row=4, max_row=n + 4), titles_from_data=True)
    linea.set_categories(Reference(comp, min_col=1, min_row=5, max_row=n + 4))
    linea.height, linea.width = 8, 18
    linea.roundedCorners = False
    linea.legend.overlay = False
    linea.title.overlay = False
    linea.x_axis.delete = False
    linea.y_axis.delete = False
    ws.add_chart(linea, "A38")

    barras = BarChart()
    barras.title = "Restricciones por tipo"
    barras.add_data(Reference(ws, min_col=2, max_col=2, min_row=18, max_row=fin_tipos), titles_from_data=True)
    barras.set_categories(Reference(ws, min_col=1, min_row=19, max_row=fin_tipos))
    barras.height, barras.width = 8, 14
    barras.roundedCorners = False
    barras.legend = None
    barras.title.overlay = False
    barras.x_axis.delete = False
    barras.y_axis.delete = False
    ws.add_chart(barras, "G38")

    for col, w in (("A", 36), ("B", 14), ("C", 12), ("D", 16), ("E", 16), ("G", 62), ("H", 14), ("I", 12)):
        ws.column_dimensions[col].width = w


def comparacion_totales(wb, d):
    ws = wb["Comparación"]
    n = len(d["comparacion"]["semanas"])
    fila = n + 6
    ws.cell(fila, 1, "Total").font = F_NEGRITA
    for j in (4, 7, 8, 9, 10, 11):
        l = get_column_letter(j)
        ws.cell(fila, j, f"=SUM({l}5:{l}{n + 4})").font = F_NEGRITA
    ws.cell(fila, 5, f'=IFERROR(1-G{fila}/D{fila},"")').number_format = PCT
    ws.cell(fila, 6, f'=IFERROR(1-H{fila}/D{fila},"")').number_format = PCT
    ws.cell(fila + 2, 1, "Modelo experimental: mismas restricciones y tiempos de respuesta; en el manual el faltante se detecta el día en que "
                         "se necesita y lo pendiente se retoma cada semana con la probabilidad de Parámetros. No es una medición.").font = F_SUB


def parametros(wb, d):
    ws = wb.create_sheet("Parámetros")
    p = d["parametros"]
    ws["A1"], ws["A1"].font = "Parámetros de la simulación (hipótesis, no mediciones)", F_TITULO
    ws["A2"], ws["A2"].font = "Se validan en terreno con las preguntas 1, 2 y 4 de ideas/vigila2-example/4-Propuesta/VALIDACION-Y-VACIOS.md", F_SUB
    ws["A3"], ws["A3"].font = "Texto azul = valor de entrada. Para cambiarlos, edita simulacion/parametros.ts y vuelve a simular.", F_SUB
    fila = 5
    ws.cell(fila, 1, "Configuración").font = F_NEGRITA
    for k, v in p["config"].items():
        fila += 1
        ws.cell(fila, 1, k).font = F_NORMAL
        ws.cell(fila, 2, v).font = F_INPUT
    fila += 2
    ws.cell(fila, 1, "Escenarios").font = F_NEGRITA
    fila += 1
    claves = [k for k in next(iter(p["escenarios"].values())) if k != "descripcion"]
    cabecera(ws, fila, ["Escenario", "Peso semanal", "Descripción", *claves])
    for nombre, e in p["escenarios"].items():
        fila += 1
        ws.cell(fila, 1, nombre).font = F_NORMAL
        ws.cell(fila, 2, p["mezclaSemanas"][nombre]).number_format = "0%"
        ws.cell(fila, 2).font = F_INPUT
        ws.cell(fila, 3, e["descripcion"]).font = F_NORMAL
        for j, k in enumerate(claves, 4):
            v = e[k]
            cell = ws.cell(fila, j, f"{v[0]}–{v[1]}" if isinstance(v, list) else v)
            cell.font = F_INPUT
    fila += 2
    ws.cell(fila, 1, "Distribución de tipos (compromisos de reunión)").font = F_NEGRITA
    for k, v in p["distribucionTipos"].items():
        fila += 1
        ws.cell(fila, 1, k).font = F_NORMAL
        ws.cell(fila, 2, v).number_format = "0%"
        ws.cell(fila, 2).font = F_INPUT
    fila += 2
    ws.cell(fila, 1, "Modelo manual (línea base)").font = F_NEGRITA
    for k, v in p["manual"].items():
        fila += 1
        ws.cell(fila, 1, k).font = F_NORMAL
        ws.cell(fila, 2, v).font = F_INPUT
    ws.column_dimensions["A"].width = 40
    ws.column_dimensions["B"].width = 14
    ws.column_dimensions["C"].width = 60
    for j in range(4, 4 + len(claves)):
        ws.column_dimensions[get_column_letter(j)].width = 14


def validacion(wb, d):
    ws = wb.create_sheet("Validación")
    v = d["validacion"]
    ws["A1"], ws["A1"].font = "Validación del agente Restricciones", F_TITULO
    ws["A2"], ws["A2"].font = "Invariantes revisadas sobre toda la simulación (límites no negociables de AGENTS.md)", F_SUB
    cabecera(ws, 4, ["Regla", "Valor", "Esperado", "Result"])
    fila = 4
    for ch in v["checks"]:
        fila += 1
        for j, x in enumerate((ch["regla"], ch["valor"], ch["esperado"], "OK" if ch["ok"] else "FALLA"), 1):
            ws.cell(fila, j, x).font = F_NORMAL
    fila += 2
    ws.cell(fila, 1, "Inconsistencias inyectadas (el agente debe resistirlas)").font = F_NEGRITA
    for k, n in v["inconsistenciasInyectadas"].items():
        fila += 1
        ws.cell(fila, 1, k).font = F_NORMAL
        ws.cell(fila, 2, n)
    fila += 2
    ws.cell(fila, 1, "Llamadas al agente").font = F_NEGRITA
    fila += 1
    cabecera(ws, fila, ["Pedido", "Llamadas", "Errores", "Propuestas de liberación", "Sin evidencia", "ms"])
    for l in d["rendimiento"]["llamadas"]:
        fila += 1
        for j, k in enumerate(("pedido", "llamadas", "errores", "propuestas", "sinEvidencia", "ms"), 1):
            ws.cell(fila, j, l[k]).font = F_NORMAL
    fila += 2
    ws.cell(fila, 1, "Eventos emitidos").font = F_NEGRITA
    for k, n in d["eventos"].items():
        fila += 1
        ws.cell(fila, 1, k).font = F_NORMAL
        ws.cell(fila, 2, n)
    ws.column_dimensions["A"].width = 70
    for col in "BCDEF":
        ws.column_dimensions[col].width = 14


def perfiles(wb, d, r):
    ws = wb.create_sheet("Perfiles")
    ws["A1"], ws["A1"].font = "Perfiles de volumen: masivo (estrés) vs realista", F_TITULO
    ws["A2"], ws["A2"].font = ("El Gantt tiene 113 actividades: con 3.000 compromisos cada una carga ~30 restricciones y el PPC queda bajo "
                               "por construcción. El perfil realista deja ~6 por actividad."), F_SUB
    cabecera(ws, 4, ["Indicador", "Masivo", "Realista"])
    filas = [(f"Volumen · {k}", d["volumen"][k], r["volumen"][k], "#,##0") for k in d["volumen"]]
    for k, fmt in (("pcrManual", PCT), ("pcrAuto", PCT), ("vencidasManual", "#,##0"), ("vencidasAuto", "#,##0"),
                   ("atrasoManual", "#,##0"), ("atrasoAuto", "#,##0"), ("detencionManual", "#,##0"), ("detencionAuto", "#,##0"), ("ppcManual", PCT), ("ppcAuto", PCT),
                   ("cierreAvisoManual", "0.0"), ("cierreAvisoAuto", "0.0")):
        a, b = d["comparacion"]["total"][k], r["comparacion"]["total"][k]
        if fmt == PCT:
            a, b = pct(a), pct(b)
        filas.append((k, a, b, fmt))
    for i, (n, a, b, fmt) in enumerate(filas, 5):
        ws.cell(i, 1, n).font = F_NORMAL
        for j, v in ((2, a), (3, b)):
            ws.cell(i, j, v).number_format = fmt
    ws.column_dimensions["A"].width = 36
    ws.column_dimensions["B"].width = 14
    ws.column_dimensions["C"].width = 14


def main():
    args = sys.argv[1:]
    realista_path = None
    if "--realista" in args:
        i = args.index("--realista")
        realista_path = args[i + 1]
        del args[i:i + 2]
    if len(args) != 2:
        raise SystemExit(__doc__)
    with open(args[0], encoding="utf-8") as f:
        d = json.load(f)
    r = None
    if realista_path:
        with open(realista_path, encoding="utf-8") as f:
            r = json.load(f)

    wb = Workbook()
    wb.remove(wb.active)
    tabla(wb, "Gantt", d["gantt"], "Carta Gantt de la Obra A con avance simulado")
    tabla(wb, "Restricciones", d["restricciones"], "Registro de restricciones (creadas por el agente)")
    tabla(wb, "Reuniones", d["reuniones"], "Reuniones semanales (lookahead de 2 semanas)")
    tabla(wb, "Inventario", d["inventario"], "Necesidades de material, stock y faltantes por actividad")
    tabla(wb, "Movimientos", d["movimientos"], "Entradas (guías), salidas (vales) y desvíos sin vale")
    tabla(wb, "Evidencias", d["evidencias"], "Evidencia documental simulada (guías, vales, RDI, permisos, fotos)")
    tabla(wb, "Comunicaciones", d["mensajes"], "Preguntas, recordatorios, respuestas y firmas (WhatsApp y web, simulados)")
    tabla(wb, "Aprobaciones", d["aprobaciones"], "Propuestas de liberación firmadas por el jefe de obra (simulado)")
    tabla(wb, "Comparación", d["comparacion"]["semanas"], "Seguimiento manual vs Vigila2 por semana (modelo experimental)")
    comparacion_totales(wb, d)
    parametros(wb, d)
    validacion(wb, d)
    if r:
        perfiles(wb, d, r)
    dashboard(wb, d, r)
    wb.calculation = CalcProperties(fullCalcOnLoad=True)
    wb.save(args[1])
    print(f"{args[1]} · {len(wb.sheetnames)} hojas")


if __name__ == "__main__":
    main()

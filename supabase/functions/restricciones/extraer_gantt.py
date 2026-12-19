"""Extrae la Carta Gantt de la Obra A (xlsx) a un módulo TypeScript para el agente Restricciones.

Uso (desde la raíz del repo, solo biblioteca estándar):
    python3 -I supabase/functions/restricciones/extraer_gantt.py \
        "ideas/recursos/A_Edificio_Mirador_Los_Aromos_14p/02_Carta_Gantt_A_Edificio_Mirador_Los_Aromos.xlsx" \
        supabase/functions/restricciones/gantt_obra_a.ts

La Edge Function no puede leer el xlsx en ejecución: el programa va empaquetado como datos.
Vuelve a correrlo cada vez que cambie el Gantt.
"""

import json
import sys
import xml.etree.ElementTree as ET
from datetime import date, timedelta
from zipfile import ZipFile

EXCEL_EPOCH = date(1899, 12, 30)
HEADER_ROW = 7


def iso(serial: str) -> str | None:
    if serial in ("", None):
        return None
    return (EXCEL_EPOCH + timedelta(days=int(float(serial)))).isoformat()


def number(value: str) -> float | None:
    return None if value == "" else round(float(value), 4)


def read_rows(book: ZipFile, sheet: str) -> dict[int, dict[str, str]]:
    shared = []
    if "xl/sharedStrings.xml" in book.namelist():
        shared = ["".join(s.itertext()) for s in ET.fromstring(book.read("xl/sharedStrings.xml"))]
    rows: dict[int, dict[str, str]] = {}
    for row in ET.fromstring(book.read(sheet)).findall(".//{*}row"):
        cells = {}
        for cell in row:
            col = "".join(ch for ch in cell.get("r") if ch.isalpha())
            kind = cell.get("t")
            if kind == "inlineStr":
                value = "".join(cell.itertext())
            else:
                value = cell.findtext("{*}v", "")
                if kind == "s" and value:
                    value = shared[int(value)]
            cells[col] = value
        rows[int(row.get("r"))] = cells
    return rows


def main(source: str, target: str) -> None:
    with ZipFile(source) as book:
        rows = read_rows(book, "xl/worksheets/sheet1.xml")

    header = rows[5]  # Inicio de obra en C5 · fecha de corte en F5 · término en I5
    expected = ["ID", "EDT", "Actividad", "Dur. (dh)", "Predecesoras", "Inicio", "Fin", "Holgura (dh)", "Crítica"]
    found = [rows[HEADER_ROW].get(c, "") for c in "ABCDEFGHI"]
    if found != expected:
        raise SystemExit(f"Encabezado del Gantt inesperado: {found}")

    activities = []
    for r in sorted(k for k in rows if k > HEADER_ROW):
        c = rows[r]
        if not c.get("A", "").isdigit():
            continue
        activities.append({
            "id": int(c["A"]),
            "edt": c["B"],
            "nombre": c["C"],
            "duracion": int(float(c["D"] or 0)),
            "predecesoras": c.get("E", ""),
            "inicio": iso(c["F"]),
            "fin": iso(c["G"]),
            "holgura": int(float(c.get("H") or 0)),
            "critica": c.get("I") == "Sí",
            "planCorte": number(c.get("J", "")),
            "realCorte": number(c.get("K", "")),
            "inicioReal": iso(c.get("M", "")),
            "finReal": iso(c.get("N", "")),
        })

    data = {
        "obra": "Obra A · Edificio Mirador Los Aromos (ficticia)",
        "fuente": "ideas/recursos/A_Edificio_Mirador_Los_Aromos_14p/02_Carta_Gantt_A_Edificio_Mirador_Los_Aromos.xlsx",
        "inicioObra": iso(header.get("C", "")),
        "corte": iso(header.get("F", "")),
        "termino": iso(header.get("I", "")),
        "actividades": activities,
    }
    body = json.dumps(data, ensure_ascii=False, indent=2)
    with open(target, "w", encoding="utf-8") as out:
        out.write("// Generado por extraer_gantt.py desde la Carta Gantt de la Obra A. No editar a mano.\n")
        out.write('import type { Programa } from "./gantt.ts";\n\n')
        out.write(f"export const GANTT_OBRA_A: Programa = {body};\n")
    print(f"{len(activities)} actividades · corte {data['corte']} → {target}")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    main(sys.argv[1], sys.argv[2])

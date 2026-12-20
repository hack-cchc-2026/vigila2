// Keep the Node-only spreadsheet dependency local to scripts, outside the web and Edge builds.
import { makeFormula, type CellValue } from "@office-kit/xlsx/cell";
import { makeBarChart, makeBarSeries, makeChartSpace, makeLineChart } from "@office-kit/xlsx/chart";
import { addChartAt } from "@office-kit/xlsx/drawing";
import { workbookToBytes } from "@office-kit/xlsx/io";
import { makeAlignment, makeFont, makePatternFill, registerCellStyle, rgbColor } from "@office-kit/xlsx/styles";
import { columnLetterFromIndex as letter } from "@office-kit/xlsx/utils";
import { addWorksheet, createWorkbook, sheetNames } from "@office-kit/xlsx/workbook";
import {
  makeAutoFilter, setAutoFilter, setCell, setColumnWidths, setComment, setFreezePanes, setRowHeight,
  type Worksheet,
} from "@office-kit/xlsx/worksheet";

export { letter, makeFormula, setCell, setColumnWidths, setComment, sheetNames, workbookToBytes, type Worksheet };

type Column<T> = [keyof T, string, number, ("date" | "percent")?];

/** Sheet names outside plain ASCII words are quoted in references, as Excel writes them. */
/** Percent points to a spreadsheet fraction, without binary noise such as 0.35100000000000003. */
export const percent = (points: number) => Number((points / 100).toPrecision(12));

export const quote = (sheet: string) => /^[A-Za-z_]\w*$/.test(sheet) ? sheet : `'${sheet.replaceAll("'", "''")}'`;

export function reportWorkbook() {
  const book = createWorkbook();
  book.calcProperties = { fullCalcOnLoad: true };
  const font = makeFont({ name: "Arial", size: 10 });
  const bold = makeFont({ ...font, bold: true });
  const input = makeFont({ ...font, color: rgbColor("0000FF") });
  const fill = (color: string) => makePatternFill({ patternType: "solid", fgColor: rgbColor(color) });
  const kpi = { font: bold, fill: fill("EAF1F8") };
  const styles = {
    normal: registerCellStyle(book, { font }),
    bold: registerCellStyle(book, { font: bold }),
    title: registerCellStyle(book, { font: makeFont({ ...bold, size: 14, color: rgbColor("1F3A5F") }) }),
    note: registerCellStyle(book, { font: makeFont({ ...font, italic: true, color: rgbColor("555555") }) }),
    header: registerCellStyle(book, {
      font: makeFont({ ...bold, color: rgbColor("FFFFFF") }), fill: fill("1F3A5F"),
      alignment: makeAlignment({ wrapText: true, vertical: "center" }),
    }),
    input: registerCellStyle(book, { font: input }),
    weight: registerCellStyle(book, { font: input, numberFormat: "0%" }),
    date: registerCellStyle(book, { font, numberFormat: "dd-mm-yyyy" }),
    percent: registerCellStyle(book, { font, numberFormat: "0.0%" }),
    count: registerCellStyle(book, { font, numberFormat: "#,##0" }),
    decimal: registerCellStyle(book, { font, numberFormat: "0.0" }),
    kpi: registerCellStyle(book, kpi),
    kpiPercent: registerCellStyle(book, { ...kpi, numberFormat: "0.0%" }),
    kpiCount: registerCellStyle(book, { ...kpi, numberFormat: "#,##0" }),
  };

  function sheet(name: string, title: string, note: string) {
    const ws = addWorksheet(book, name);
    setCell(ws, 1, 1, title, styles.title);
    setCell(ws, 2, 1, note, styles.note);
    return ws;
  }

  function row(ws: Worksheet, index: number, values: CellValue[], style = styles.normal, start = 1) {
    values.forEach((value, i) => setCell(ws, index, start + i, value, style));
    if (style === styles.header) setRowHeight(ws, index, 30);
  }

  function table<T>(name: string, title: string, note: string, data: T[], columns: Column<T>[]) {
    const ws = sheet(name, title, note);
    row(ws, 4, columns.map(([, label]) => label), styles.header);
    setColumnWidths(ws, columns.map(([, , width]) => width));
    setFreezePanes(ws, "B5");
    if (data.length) {
      setAutoFilter(ws, makeAutoFilter({ ref: `A4:${letter(columns.length)}${data.length + 4}` }));
    }
    data.forEach((record, index) => {
      columns.forEach(([key, , , format], col) => {
        const raw = record[key];
        let value: CellValue;
        if (raw == null || raw === "") value = null;
        else if (Array.isArray(raw)) value = raw.join(", ");
        else if (typeof raw === "boolean") value = raw ? "Sí" : "No";
        else if (typeof raw === "number") value = format === "percent" ? percent(raw) : raw;
        else if (typeof raw === "string") {
          // Some inventory reviews are statuses ("previa", "agendada"), not dates.
          value = format === "date" && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? new Date(raw) : raw;
        } else throw new Error(`Dato inválido: ${name}.${String(key)}`);
        setCell(ws, index + 5, col + 1, value, styles[format ?? "normal"]);
      });
    });
    function range(key: keyof T) {
      const col = letter(columns.findIndex(([field]) => field === key) + 1);
      return `${quote(name)}!$${col}$5:$${col}$${4 + Math.max(1, data.length)}`;
    }
    return { ws, range };
  }
  return { book, styles, sheet, row, table };
}

export function addReportChart(
  ws: Worksheet, at: string, kind: "line" | "bar", title: string,
  categories: string, data: { title: string; range: string }[],
) {
  const line = kind === "line";
  const series = data.map(({ title, range }, idx) => makeBarSeries({
    idx, tx: { kind: "ref", ref: title }, cat: { ref: categories, cacheKind: line ? "num" : "str" },
    val: { ref: range },
  }));
  const space = makeChartSpace({
    title,
    legend: line ? { position: "r", overlay: false } : undefined,
    plotArea: {
      chart: line ? makeLineChart({ series, axIds: [10, 100] })
        : makeBarChart({ series, axIds: [10, 100], barDir: "col", grouping: "clustered" }),
      catAx: { axId: 10, crossAx: 100, position: "b", delete: false, title: line ? { text: "Semana" } : undefined },
      valAx: {
        axId: 100, crossAx: 10, position: "l", delete: false,
        title: line ? { text: "PCR" } : undefined,
        numFmt: line ? { formatCode: "0%", sourceLinked: false } : undefined,
      },
    },
  });
  addChartAt(ws, at, { space }, { widthPx: line ? 680 : 529, heightPx: 302 });
}

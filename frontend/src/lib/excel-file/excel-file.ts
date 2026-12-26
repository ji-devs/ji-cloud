// A small writer of Excel files (.xlsx): one sheet with a heading above its columns.
//
// In a CSV file a spreadsheet guesses what a cell is, so it calculates a name such as "=1+1" and splits the lines by
// the language of the computer. Here every cell says itself what it is. The file is a zip archive, not compressed.
// Consumers: the export of a code's sessions. Cases: excel-file.test.ts. The API writes its own (endpoints/admin.rs).

export type ExcelCell = string | number | Date | { readonly percent: number } | null;

export interface ExcelColumn {
  readonly title: string;
  /** In letters. */
  readonly width: number;
}

export const EXCEL_FILE_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** The most that Excel takes in one cell. */
const MAX_CELL_LENGTH = 32_767;

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const RELATIONS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PACKAGE = "http://schemas.openxmlformats.org/package/2006";

// The places in `cellXfs` below.
const STYLE = { title: 1, date: 2, percent: 3 } as const;

const PARTS: Readonly<Record<string, string>> = {
  "[Content_Types].xml":
    `<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
    `<Override PartName="/xl/workbook.xml" ContentType="${EXCEL_FILE_TYPE}.main+xml"/>` +
    '<Override PartName="/xl/sheet.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
  "_rels/.rels": `<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${RELATIONS}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
  "xl/workbook.xml": `<workbook xmlns="${MAIN}" xmlns:r="${RELATIONS}"><bookViews><workbookView/></bookViews><sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets></workbook>`,
  "xl/_rels/workbook.xml.rels":
    `<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${RELATIONS}/worksheet" Target="sheet.xml"/>` +
    `<Relationship Id="rId2" Type="${RELATIONS}/styles" Target="styles.xml"/></Relationships>`,
  "xl/styles.xml":
    `<styleSheet xmlns="${MAIN}"><numFmts count="1"><numFmt numFmtId="164" formatCode="mmm\\ d\\,\\ yyyy\\ h:mm\\ AM/PM"/></numFmts>` +
    '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
    '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
    "<borders count=\"1\"><border><left/><right/><top/><bottom/><diagonal/></border></borders>" +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
    '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
    '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
    '<xf numFmtId="9" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>',
};

const ENTITIES: Readonly<Record<string, string>> = { "&": "&amp;", "<": "&lt;", ">": "&gt;" };

/** Without what XML can't hold. Excel reads "_x0041_" as a letter, so such an underscore is written as one itself. */
function xmlText(text: string): string {
  return text
    .slice(0, MAX_CELL_LENGTH)
    .replace(/[^\t\n\r\u{20}-\u{D7FF}\u{E000}-\u{FFFD}\u{10000}-\u{10FFFF}]/gu, "")
    .replace(/_(?=x[0-9a-f]{4}_)/gi, "_x005F_")
    .replace(/[&<>]/g, (sign) => ENTITIES[sign] ?? "");
}

/** What a cell has besides its place. */
interface CellXml {
  readonly attributes: string;
  readonly content: string;
}

const textCell = (text: string, style = 0): CellXml => ({
  attributes: ` t="inlineStr" s="${style}"`,
  content: `<is><t xml:space="preserve">${xmlText(text)}</t></is>`,
});

/** Empty for what is no number, which would make the whole file a damaged one. */
const numberCell = (value: number, style = 0): CellXml => ({ attributes: ` s="${style}"`, content: Number.isFinite(value) ? `<v>${value}</v>` : "" });

/** Excel's dates are days since the end of 1899, on the clock of the person who makes the file. */
function excelDays(date: Date): number {
  return (date.getTime() - date.getTimezoneOffset() * 60_000 - Date.UTC(1899, 11, 30)) / 86_400_000;
}

function cellXml(cell: ExcelCell): CellXml {
  if (cell === null) return { attributes: "", content: "" };
  if (typeof cell === "string") return textCell(cell);
  if (typeof cell === "number") return numberCell(cell);
  if (cell instanceof Date) return numberCell(excelDays(cell), STYLE.date);
  return numberCell(cell.percent / 100, STYLE.percent);
}

/** "A" to "Z", then "AA". */
function columnName(at: number): string {
  return (at < 26 ? "" : columnName(Math.floor(at / 26) - 1)) + String.fromCharCode(65 + (at % 26));
}

function rowXml(cells: readonly CellXml[], at: number): string {
  const row = at + 1;
  return `<row r="${row}">${cells.map(({ attributes, content }, column) => `<c r="${columnName(column)}${row}"${attributes}>${content}</c>`).join("")}</row>`;
}

function sheetXml(columns: readonly ExcelColumn[], rows: readonly (readonly ExcelCell[])[]): string {
  const widths = columns.map(({ width }, at) => `<col min="${at + 1}" max="${at + 1}" width="${width}" customWidth="1"/>`).join("");
  const lines = [columns.map(({ title }) => textCell(title, STYLE.title)), ...rows.map((row) => row.map(cellXml))];
  return (
    `<worksheet xmlns="${MAIN}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` +
    `<cols>${widths}</cols><sheetData>${lines.map(rowXml).join("")}</sheetData></worksheet>`
  );
}

export function excelFile(columns: readonly ExcelColumn[], rows: readonly (readonly ExcelCell[])[]): Blob {
  return new Blob([zip({ ...PARTS, "xl/sheet.xml": sheetXml(columns, rows) })], { type: EXCEL_FILE_TYPE });
}

// ---------- the archive ----------

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, byte) => {
  let value = byte;
  for (let bit = 0; bit < 8; bit++) value = value & 1 ? (value >>> 1) ^ 0xedb88320 : value >>> 1;
  return value;
});

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = (crc >>> 8) ^ (CRC_TABLE[(crc ^ byte) & 0xff] ?? 0);
  return (crc ^ 0xffffffff) >>> 0;
}

/** Numbers of two or four bytes, the lowest first. */
function littleEndian(...fields: readonly (readonly [size: 2 | 4, value: number])[]): Uint8Array {
  return Uint8Array.from(fields.flatMap(([size, value]) => Array.from({ length: size }, (_, at) => (value >>> (at * 8)) & 0xff)));
}

/** The files one after the other, then the list of them. */
function zip(parts: Readonly<Record<string, string>>): Uint8Array<ArrayBuffer> {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const list: Uint8Array[] = [];
  const size = (all: readonly Uint8Array[]): number => all.reduce((sum, { length }) => sum + length, 0);
  for (const [path, xml] of Object.entries(parts)) {
    const name = encoder.encode(path);
    const data = encoder.encode(XML + xml);
    // Version 2.0, no flags, not compressed, 1 January 1980.
    const about = littleEndian([2, 20], [2, 0], [2, 0], [2, 0], [2, 0x21], [4, crc32(data)], [4, data.length], [4, data.length], [2, name.length], [2, 0]);
    list.push(littleEndian([4, 0x02014b50], [2, 20]), about, littleEndian([2, 0], [2, 0], [2, 0], [4, 0], [4, size(chunks)]), name);
    chunks.push(littleEndian([4, 0x04034b50]), about, name, data);
  }
  const count = Object.keys(parts).length;
  const end = littleEndian([4, 0x06054b50], [2, 0], [2, 0], [2, count], [2, count], [4, size(list)], [4, size(chunks)], [2, 0]);
  const all = [...chunks, ...list, end];
  const file = new Uint8Array(size(all));
  let at = 0;
  for (const chunk of all) {
    file.set(chunk, at);
    at += chunk.length;
  }
  return file;
}

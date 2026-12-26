// Reads the cells back out of an Excel file that excel-file.ts wrote. For tests only.

/** The checksum of the archive, worked out bit by bit. */
function crc32(bytes: Uint8Array): number {
  let crc = ~0;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return ~crc >>> 0;
}

/** The files of an archive that is not compressed. Throws when the list at its end, a size or a checksum is wrong. */
export async function partsOf(file: Blob): Promise<ReadonlyMap<string, string>> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(bytes.buffer);
  const text = (from: number, length: number): string => new TextDecoder().decode(bytes.subarray(from, from + length));
  const end = bytes.length - 22;
  if (view.getUint32(end, true) !== 0x06054b50) throw new Error("no end");
  const parts = new Map<string, string>();
  let at = view.getUint32(end + 16, true);
  for (let left = view.getUint16(end + 10, true); left > 0; left--) {
    if (view.getUint32(at, true) !== 0x02014b50) throw new Error("no entry");
    const [checksum, size, nameLength, start] = [view.getUint32(at + 16, true), view.getUint32(at + 24, true), view.getUint16(at + 28, true), view.getUint32(at + 42, true)];
    const name = text(at + 46, nameLength);
    if (view.getUint32(start, true) !== 0x04034b50 || text(start + 30, nameLength) !== name) throw new Error(`no file ${name}`);
    const from = start + 30 + nameLength;
    if (crc32(bytes.subarray(from, from + size)) !== checksum) throw new Error(`${name} is damaged`);
    parts.set(name, text(from, size));
    at += 46 + nameLength;
  }
  if (at !== end) throw new Error("the list has another length");
  return parts;
}

/** The rows of the sheet, the titles first. */
export async function cellsOf(file: Blob): Promise<(string | number | null)[][]> {
  const sheet = new DOMParser().parseFromString((await partsOf(file)).get("xl/sheet.xml") ?? "", "application/xml");
  if (sheet.querySelector("sheetData") === null || sheet.querySelector("parsererror, f") !== null) throw new Error("not a sheet, or it has a formula");
  return [...sheet.querySelectorAll("row")].map((row) =>
    [...row.querySelectorAll("c")].map((cell) => {
      const [text, value] = [cell.querySelector("t"), cell.querySelector("v")];
      return text !== null ? text.textContent : value === null ? null : Number(value.textContent);
    }),
  );
}

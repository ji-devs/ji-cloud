import { expect, it } from "vitest";
import { excelFile, type ExcelCell } from "./excel-file";
import { cellsOf, partsOf } from "./testing";

const write = (...cells: ExcelCell[]): Blob => excelFile([{ title: "A <title>", width: 10 }], cells.map((cell) => [cell]));

it("is a whole archive in which every part is XML", async () => {
  const parts = await partsOf(write("a"));
  expect([...parts.keys()]).toEqual(["[Content_Types].xml", "_rels/.rels", "xl/workbook.xml", "xl/_rels/workbook.xml.rels", "xl/styles.xml", "xl/sheet.xml"]);
  for (const xml of parts.values()) expect(new DOMParser().parseFromString(xml, "application/xml").querySelector("parsererror")).toBeNull();
});

it.each(["=1+1", "\t=1", "a,b;c", 'a "b"', "<b>&amp;</b>", " two  spaces ", "one\ntwo", "דָּנָה 🎈", "007", ""])("keeps the text %j", async (text) => {
  expect(await cellsOf(write(text))).toEqual([["A <title>"], [text]]);
});

it("leaves out what the file can't hold", async () => {
  expect(await cellsOf(write("a\u0000\u001fb\ud800c", "x".repeat(40_000)))).toEqual([["A <title>"], ["abc"], ["x".repeat(32_767)]]);
  expect(await cellsOf(write("_x0041_"))).toEqual([["A <title>"], ["_x005F_x0041_"]]);
});

it("has numbers, percents and dates as such, and empty cells", async () => {
  const [, ...rows] = await cellsOf(write(1.5, { percent: 51 }, new Date(2024, 1, 4, 12, 0), null, NaN, new Date("?")));
  expect(rows).toEqual([[1.5], [0.51], [45326.5], [null], [null], [null]]);
});

it("names the places of its cells, also past the 26th column", async () => {
  const columns = Array.from({ length: 28 }, () => ({ title: "x", width: 5 }));
  const sheet = (await partsOf(excelFile(columns, []))).get("xl/sheet.xml") ?? "";
  expect([...sheet.matchAll(/<c r="(\w+)"/g)].map(([, place]) => place).filter((_, at) => [0, 25, 26, 27].includes(at))).toEqual(["A1", "Z1", "AA1", "AB1"]);
});

// The addresses, the QR codes and the document of the student cards.
import { beforeEach, expect, it } from "vitest";
import type { Class, Student } from "../../contract/index";
import { qrCodeSvg } from "../qr-dialog/qr-code";
import { characterUrl } from "./art";
import { cardsDocument, cardUrl, classCodeText, classUrl, COPY_LINK, COPY_NAME, familyUrl, pageCount, qrSvg } from "./cards";
import { CARDS_STYLE } from "./cards-style";

let urls = 0;
beforeEach(() => {
  URL.createObjectURL = () => `blob:${String((urls += 1))}`;
});

const ID = "00000000-0000-4000-8000-000000000001";
const makeStudent = (name: string, at = 0): Student => ({ id: ID, name, character: at, password: "sun 12", cardToken: `tok-${String(at)}` }) as Student;
const makeClass = (names: readonly string[], name = "Kita Gimel"): Class => ({ id: ID, name, code: 1234, ageRange: "upToSix", studentCount: names.length, archivedAt: null, createdAt: "2026-01-01T00:00:00Z", modules: [], students: names.map(makeStudent) });
const documentOf = (classroom: Class, withLinks = false): Document => new DOMParser().parseFromString(cardsDocument(classroom, withLinks), "text/html");
const textsOf = (root: ParentNode, selector: string): string[] => [...root.querySelectorAll(selector)].map(({ textContent }) => textContent);

it("makes the addresses, with what is secret after the hash", () => {
  const { origin } = window.location;
  expect([cardUrl("6f1c"), classUrl("001234"), familyUrl(ID)]).toEqual([`${origin}/kids#card=6f1c`, `${origin}/kids/001234`, `${origin}/kids/family#${ID}`]);
});

it("shows a class code with six digits", () => {
  expect([0, 1234, 999999].map(classCodeText)).toEqual(["000000", "001234", "999999"]);
});

it("gives the QR code a view box and no XML header", () => {
  const svg = qrSvg("https://jigzi.org/kids/123456");
  expect(svg.startsWith('<svg width="200" height="200" viewBox="0 0 200 200" ')).toBe(true);
  expect(svg.match(/viewBox/g)).toHaveLength(1);
  expect(svg.slice(svg.indexOf("<path"))).toBe(((all) => all.slice(all.indexOf("<path")))(qrCodeSvg("https://jigzi.org/kids/123456", 200, "medium")));
});

it.each([
  [0, 0],
  [1, 1],
  [5, 1],
  [6, 2],
  [200, 40],
])("puts %i students on %i pages", (students, pages) => {
  expect(pageCount(students)).toBe(pages);
  expect(documentOf(makeClass(Array.from({ length: students }, () => "Noa"))).querySelectorAll("section")).toHaveLength(pages);
});

it("fills the pages in the order of the students", () => {
  const cards = documentOf(makeClass(["A", "B", "C", "D", "E", "F"]));
  expect([...cards.querySelectorAll("section")].map((page) => textsOf(page, "h2"))).toEqual([["A", "B", "C", "D", "E"], ["F"]]);
});

it("has on a card what a student needs", () => {
  const cards = documentOf(makeClass(["Noa"]));
  const card = cards.querySelector("article");
  if (card === null) throw new Error("no card");
  expect(textsOf(card, "h2, .class, dt, dd, li, .how p")).toEqual(["Noa", "Kita Gimel", "Class code", "001234", "Password", "sun 12", "Go to: jigzi.org/kids and enter the code", "Find your name", "Enter your password", "OR", "Scan your QR code"]);
  expect(card.querySelector(".character")?.getAttribute("src")).toBe(characterUrl(0));
  expect(card.querySelector(".logo")?.getAttribute("alt")).toBe("jigzi.org/kids");
  expect(card.querySelector(".qr path")?.getAttribute("d")).toBe(/ d="([^"]*)"/.exec(qrSvg(cardUrl("tok-0")))?.[1]);
  expect([cards.title, cards.documentElement.lang, cards.querySelector("style")?.textContent]).toEqual(["Student cards", "en", CARDS_STYLE]);
});

it("has buttons that copy the students' links only when asked", () => {
  const classroom = makeClass([`Noa "N" <L>`, "Dan"]);
  expect(documentOf(classroom).querySelector("button")).toBeNull();
  const buttons = [...documentOf(classroom, true).querySelectorAll("article button")];
  expect(buttons.map((button) => [button.textContent, button.getAttribute("aria-label"), button.getAttribute(COPY_NAME), button.getAttribute(COPY_LINK)])).toEqual([
    ["Copy link", `Copy link for Noa "N" <L>`, `Noa "N" <L>`, cardUrl("tok-0")],
    ["Copy link", "Copy link for Dan", "Dan", cardUrl("tok-1")],
  ]);
  expect(CARDS_STYLE).toContain("@media print { button { display: none; } }");
});

it("shows names as text", () => {
  const name = `<img src=x> & "Noa's" &lt;`;
  const cards = documentOf(makeClass([name], "<b>1</b>"));
  expect([...textsOf(cards, "h2"), ...textsOf(cards, ".class"), cards.querySelectorAll("article img").length]).toEqual([name, "<b>1</b>", 2]);
});

// The numbers are those of 32-bit floats (Swift's Float, which writes them as Rust does).
it.each([
  [0, "32", "27"],
  [37, "32", "27"],
  [38, "31.871344", "27"],
  [41, "29.539295", "27"],
  [45, "26.913578", "26.913578"],
  [60, "20.185184", "20.185184"],
  [70, "17.301586", "17.301586"],
])("makes a name of %i letters smaller to fit", (length, student, classroom) => {
  // Counted in characters, not in the two halves that JavaScript has for this one.
  const text = "😀".repeat(length);
  const cards = documentOf(makeClass([text], text));
  expect([cards.querySelector("h2")?.getAttribute("style"), cards.querySelector(".class")?.getAttribute("style")]).toEqual([`--s:${student}`, `--s:${classroom}`]);
});

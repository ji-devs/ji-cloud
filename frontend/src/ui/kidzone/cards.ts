// Printable student cards: A4, five to a page (frontend/apps/crates/components/src/kidzone/cards.rs). One document serves
// as both the preview and the print-out, so what the teacher sees is what comes out of the printer.
//
// Owns: the addresses in the QR codes of KidZone, their pictures and the cards' document.
// External contract: "#card=<token>" (pages/kids reads it), and the token of a family link after the hash of /kids/family.
// The secrets come after the hash, so they never reach a server's logs.
// Consumers: pages/kids, pages/classroom/kidzones. Cases: cards.test.ts.
import type { Class, ClassCode, FamilyToken, Student } from "../../contract/index";
import { f32Text } from "../../lib/f32-text";
import { routeToString } from "../../lib/routes";
import { qrCodeSvg } from "../qr-dialog/qr-code";
import { cardLogoUrl, characterUrl } from "./art";
import { CARDS_STYLE } from "./cards-style";

export const CARDS_PER_PAGE = 5;

/** On a card's "Copy link" button: the link, and whose it is */
export const COPY_LINK = "data-link";
export const COPY_NAME = "data-name";

const QR_WIDTH = 200;

/** Units of the column with the student's name. */
const NAME_COLUMN = 436;

export function pageCount(students: number): number {
  return Math.ceil(students / CARDS_PER_PAGE);
}

/** ClassCode as it is always shown, with six digits (shared/rust/src/domain/class.rs:58-62). */
export function classCodeText(code: ClassCode): string {
  return String(code).padStart(6, "0");
}

/**
 * The address in a card's QR code, which teachers can also copy and send. It signs the student in without a password, and
 * stops working when they get a new one.
 */
export function cardUrl(token: string): string {
  return `${window.location.origin}${routeToString({ Kids: { StudentCode: null } })}#card=${token}`;
}

/** The address in a class's QR code; `code` with its zeros (classCodeText). */
export function classUrl(code: string): string {
  return `${window.location.origin}${routeToString({ Kids: { StudentCode: code } })}`;
}

/** The address that opens an approved JIG for the family. */
export function familyUrl(token: FamilyToken): string {
  return `${window.location.origin}${routeToString({ Kids: "Family" })}#${token}`;
}

/** A QR code as SVG. Without the XML header it can sit inside HTML, and with a view box it scales. */
export function qrSvg(text: string): string {
  const svg = qrCodeSvg(text, QR_WIDTH, "medium");
  const size = `width="${QR_WIDTH}" height="${QR_WIDTH}"`;
  return svg.slice(svg.indexOf("<svg")).replace(size, `${size} viewBox="0 0 ${QR_WIDTH} ${QR_WIDTH}"`);
}

function escape(text: string): string {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** A font size that fits `text` in two lines of the name column, in f32 as cards.rs:72-76 computes it. */
function fit(text: string, largest: number): string {
  const chars = Math.max([...text].length, 1);
  return f32Text(Math.min(Math.fround((2 * NAME_COLUMN) / Math.fround(Math.fround(0.72) * chars)), largest));
}

/** Copies the student's link. Only in the preview: the styles leave it out of the print-out. */
function copyButton(student: Student, url: string): string {
  const name = escape(student.name);
  return `<button type="button" aria-label="Copy link for ${name}" ${COPY_NAME}="${name}" ${COPY_LINK}="${url}">Copy link</button>`;
}

function card(classroom: Class, student: Student, withLinks: boolean): string {
  const url = cardUrl(student.cardToken);
  return `<article>
<img class="character" src="${characterUrl(student.character)}" alt="">
<div class="who">
<h2 dir="auto" style="--s:${fit(student.name, 32)}">${escape(student.name)}</h2>
<p class="class" dir="auto" style="--s:${fit(classroom.name, 27)}">${escape(classroom.name)}</p>
</div>
<dl><div><dt>Class code</dt><dd>${classCodeText(classroom.code)}</dd></div><div><dt>Password</dt><dd>${escape(student.password)}</dd></div></dl>
<div class="qr">${qrSvg(url)}</div>
<div class="how">
<ol><li>Go to: jigzi.org/kids and enter the code</li><li>Find your name</li><li>Enter your password</li></ol>
<p class="or">OR</p><p>Scan your QR code</p>
${withLinks ? copyButton(student, url) : ""}
<img class="logo" src="${cardLogoUrl()}" alt="jigzi.org/kids">
</div>
</article>`;
}

/**
 * The whole document: a page for every five students. `withLinks` adds the buttons that copy a student's link, for the
 * host page to handle.
 */
export function cardsDocument(classroom: Class, withLinks: boolean): string {
  const { students } = classroom;
  const pages = Array.from({ length: pageCount(students.length) }, (_, page) => {
    const onPage = students.slice(page * CARDS_PER_PAGE, (page + 1) * CARDS_PER_PAGE);
    return `<section>${onPage.map((student) => card(classroom, student, withLinks)).join("")}</section>`;
  }).join("");
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Student cards</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;700;800&amp;display=swap">
<style>${CARDS_STYLE}</style></head><body>${pages}</body></html>`;
}

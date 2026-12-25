// The text of an activity that a search matched, as the parts of it to show
// (frontend/apps/crates/entry/home/src/home/dom/search_snippet.rs).
//
// The excerpt comes from the search engine with its HTML escaped and the matched words between SNIPPET_PRE and
// SNIPPET_POST. It never becomes HTML here: it is split on those markers, its entities are decoded, and every part is shown as text.
// Consumers: search-snippet. Cases: snippet.test.ts.
import type { JigMatchedActivity } from "../../../contract/index";
import { moduleKindAsStr } from "../../../lib/module-kind";
import { moduleKindText, STR_MODULE_DISPLAY_NAME } from "../../../ui/module-kind/module-kind";

/** SNIPPET_HIGHLIGHT_PRE_TAG and _POST_TAG of shared/rust/src/domain/jig.rs. */
const SNIPPET_PRE = "<mark>";
const SNIPPET_POST = "</mark>";

const STR_LEGACY = "Legacy";

export interface SnippetPart {
  readonly text: string;
  readonly highlighted: boolean;
}

/** An opening marker without its closing one, or a stray closing one, is dropped and the text around it stays plain. */
export function parseSnippet(snippet: string): SnippetPart[] {
  const parts: SnippetPart[] = [];
  let rest = snippet;
  for (;;) {
    const pre = rest.indexOf(SNIPPET_PRE);
    if (pre === -1) {
      pushPart(parts, rest, false);
      return parts;
    }
    const afterPre = rest.slice(pre + SNIPPET_PRE.length);
    const post = afterPre.indexOf(SNIPPET_POST);
    pushPart(parts, rest.slice(0, pre), false);
    if (post === -1) {
      pushPart(parts, afterPre, false);
      return parts;
    }
    pushPart(parts, afterPre.slice(0, post), true);
    rest = afterPre.slice(post + SNIPPET_POST.length);
  }
}

/** Adds text that is still escaped, to the last part when that is highlighted alike. */
function pushPart(parts: SnippetPart[], raw: string, highlighted: boolean): void {
  const text = decodeHtmlEntities(raw.replaceAll(SNIPPET_PRE, "").replaceAll(SNIPPET_POST, ""));
  if (text === "") return;
  const last = parts.at(-1);
  if (last?.highlighted === highlighted) parts[parts.length - 1] = { text: last.text + text, highlighted };
  else parts.push({ text, highlighted });
}

/** Decodes the entities an escaped excerpt can hold, in a single pass; anything else stays as it is. */
export function decodeHtmlEntities(input: string): string {
  // Up to nine characters between & and ;, as in &#x10FFFF; and &#1114111;.
  return input.replace(/&([^;&]{0,9});/g, (entity, name: string) => decodeEntity(name) ?? entity);
}

const NAMED: Readonly<Record<string, string>> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

function decodeEntity(name: string): string | undefined {
  if (Object.hasOwn(NAMED, name)) return NAMED[name];
  // Legacy behavior: a plus sign before the number is accepted
  // (frontend/apps/crates/entry/home/src/home/dom/search_snippet.rs:124-127, PB-Q-home-51).
  const number = /^#(?:[xX]\+?([0-9a-fA-F]+)|\+?([0-9]+))$/.exec(name);
  if (number === null) return undefined;
  const code = number[1] === undefined ? parseInt(number[2] ?? "", 10) : parseInt(number[1], 16);
  const isCharacter = code !== 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff);
  return isCharacter ? String.fromCodePoint(code) : undefined;
}

/** Such as "Found on activity 3 · Memory Game (+2 more)". */
export function matchedActivityLabel(matched: JigMatchedActivity): string {
  const kind = moduleKindText(STR_MODULE_DISPLAY_NAME, moduleKindAsStr(matched.kind)) ?? STR_LEGACY;
  const more = matched.moreCount > 0 ? ` (+${matched.moreCount} more)` : "";
  return `Found on activity ${matched.position} · ${kind}${more}`;
}

// Reading an id out of what a teacher pasted: a bare id, a share link or an <iframe> snippet.
//
// Owns: ParseUrlExt and the get_id_from_url that eight hosts share (components/src/stickers/embed/types/*.rs); each
// host's file gives its own link start and id pattern. The saved value is the pasted text, never the id.
// Consumers: the host files, embed.tsx, the design group's embed step. Cases: types.test.ts.
import type { Result } from "../../../../../contract/index";
import { expectJi } from "../../../../../lib/crash";
import { createMutable, type Mutable } from "../../../../../lib/mutable";

export interface UrlParser {
  /** try_parse: the text itself when a good id can be read from it. */
  tryParse(text: string): Result<string, string>;
  /** The id of a saved text, also one that tryParse refuses today; undefined without any. */
  findId(url: string): string | undefined;
  /** get_id: a saved text without an id crashes. */
  getId(url: string): string;
}

/** Rust's \w: Unicode letters, marks, digits and connectors. */
export const WORD = String.raw`\p{Alphabetic}\p{M}\p{Nd}\p{Pc}\p{Join_Control}`;

const EMBED_IFRAME_BASE = "<iframe ";

/** `isGoodId` is what a new link must meet; a saved one is read with `getIdFromUrl` alone. */
export function urlParser(getIdFromUrl: (url: string) => string | undefined, isGoodId: (id: string) => boolean, invalid: string): UrlParser {
  return {
    tryParse: (text) => {
      const id = getIdFromUrl(text);
      return id !== undefined && isGoodId(id) ? { ok: true, value: text } : { ok: false, error: "" };
    },
    findId: getIdFromUrl,
    getId: (url) => expectJi(getIdFromUrl(url), invalid),
  };
}

/**
 * `text.get(from..from + length)`: byte ranges. Everything these parsers cut is an ASCII id, so a cut with another
 * letter in it (which is fewer characters, or none, in Rust) is no id.
 */
function cut(text: string, from: number, length: number): string | undefined {
  const part = text.slice(from, from + length);
  return part.length === length && /^[\x00-\x7f]*$/.test(part) ? part : undefined;
}

const byteLength = (text: string): number => new TextEncoder().encode(text).length;

/** The parser of the hosts that differ only in the start of their links and in their id. No host has a "|" in its ids. */
export function shareLinkParser(options: { readonly shareUrlBase: string; readonly idLength: number; readonly id: RegExp; readonly invalid: string }): UrlParser {
  const { shareUrlBase, idLength, id, invalid } = options;
  const getIdFromUrl = (url: string): string | undefined => {
    if (id.test(url)) return url;
    let start: number;
    if (url.startsWith(shareUrlBase) && byteLength(url) >= shareUrlBase.length + idLength) {
      start = 0;
    } else if (url.startsWith(EMBED_IFRAME_BASE) && byteLength(url) >= EMBED_IFRAME_BASE.length + idLength) {
      start = url.indexOf(shareUrlBase);
      if (start === -1) return undefined;
    } else {
      return undefined;
    }
    const found = cut(url, start + shareUrlBase.length, idLength);
    return found !== undefined && id.test(found) ? found : undefined;
  };
  return urlParser(getIdFromUrl, (found) => !found.includes("|"), invalid);
}

/** A host that keeps nothing but its link. */
export interface UrlEmbed {
  readonly url: Mutable<string>;
}

/** Such a host while its link may still be missing. */
export interface PartialUrlEmbed {
  readonly url: Mutable<string | null>;
}

export const newPartialUrlEmbed = (): PartialUrlEmbed => ({ url: createMutable<string | null>(null) });
export const urlEmbedFromRaw = (raw: { readonly url: string }): UrlEmbed => ({ url: createMutable(raw.url) });
export const urlEmbedToRaw = (embed: UrlEmbed): { url: string } => ({ url: embed.url.get() });
export const partialUrlEmbed = (embed: UrlEmbed): PartialUrlEmbed => ({ url: createMutable<string | null>(embed.url.get()) });

/** full(): an error without a link. */
export function fullUrlEmbed(partial: PartialUrlEmbed): Result<UrlEmbed, string> {
  const url = partial.url.get();
  return url === null ? { ok: false, error: "" } : { ok: true, value: { url: createMutable(url) } };
}

/** update_from_partial: an error, and no change, without a link. */
export function updateUrlFromPartial(embed: UrlEmbed, partial: PartialUrlEmbed): Result<void, string> {
  const url = partial.url.get();
  if (url === null) return { ok: false, error: "" };
  embed.url.setNeq(url);
  return { ok: true, value: undefined };
}

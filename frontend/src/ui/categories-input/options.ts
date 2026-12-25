// The options of CategoriesInput and the search in them (components/src/categories_input/{state,dom}.rs).
// Consumer: categories-input.tsx. Cases: categories-input.test.tsx.
import type { Category, CategoryId } from "../../contract/index";
import { panic } from "../../lib/crash";

export interface CategoryOption {
  readonly id: CategoryId;
  /** With the names of its parents before it: "Holidays Chanukah Songs". */
  readonly name: string;
}

export interface CategoryMatch {
  readonly id: CategoryId;
  readonly before: string;
  readonly match: string;
  readonly after: string;
}

/** get_categories_labels: the tree in its order, each category before its children. */
export function flattenCategories(categories: readonly Category[], parents = ""): CategoryOption[] {
  return categories.flatMap(({ id, name, children }) => {
    const full = parents + name;
    return [{ id, name: full }, ...flattenCategories(children ?? [], `${full} `)];
  });
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const byteLength = (text: string): number => encoder.encode(text).length;

function matchName({ id, name }: CategoryOption, search: string): CategoryMatch | undefined {
  const lowered = name.toLowerCase();
  const at = lowered.indexOf(search);
  if (at === -1) return undefined;
  // Legacy behavior: the place is counted in the bytes of the lower-case name and then cut from the name itself, so a
  // letter whose two cases differ in length moves the match, or crashes the page
  // (frontend/apps/crates/components/src/categories_input/dom.rs:86-94, 114-131, PB-Q-_shared-chrome-46).
  const bytes = encoder.encode(name);
  const start = byteLength(lowered.slice(0, at));
  const end = start + byteLength(search);
  const isBoundary = (place: number): boolean => place === bytes.length || (place < bytes.length && ((bytes[place] ?? 0) & 0xc0) !== 0x80);
  if (!isBoundary(start) || !isBoundary(end)) return panic(`byte index ${isBoundary(start) ? end : start} is not a char boundary`);
  const cut = (from: number, to?: number): string => decoder.decode(bytes.subarray(from, to));
  return { id, before: cut(0, start), match: cut(start, end), after: cut(end) };
}

/** filtered_options_signal: new objects each time, so every option is built again. */
export function filterCategories(options: readonly CategoryOption[], text: string): CategoryMatch[] {
  const search = text.toLowerCase();
  return options.flatMap((option) => matchName(option, search) ?? []);
}

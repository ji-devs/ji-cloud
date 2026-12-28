// The options of CategoriesInput and the search in them (components/src/categories_input/{state,dom}.rs).
// Consumer: categories-input.tsx. Cases: categories-input.test.tsx.
import type { Category, CategoryId } from "../../contract/index";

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

function matchName({ id, name }: CategoryOption, search: string): CategoryMatch | undefined {
  // Letter by letter: the lower case of a few letters is longer than the letter itself.
  const letters = [...name];
  const lowered = letters.map((letter) => letter.toLowerCase());
  for (let start = 0; start <= letters.length; start += 1) {
    if (!lowered.slice(start).join("").startsWith(search)) continue;
    let end = start;
    while (lowered.slice(start, end).join("").length < search.length) end += 1;
    const cut = (from: number, to?: number): string => letters.slice(from, to).join("");
    return { id, before: cut(0, start), match: cut(start, end), after: cut(end) };
  }
  return undefined;
}

/** filtered_options_signal: new objects each time, so every option is built again. */
export function filterCategories(options: readonly CategoryOption[], text: string): CategoryMatch[] {
  const search = text.toLowerCase();
  return options.flatMap((option) => matchName(option, search) ?? []);
}

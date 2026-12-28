// The names the interface shows for each module kind.
//
// Owns: elements/src/module/_common/types.ts, keyed by the kebab-case id of the kind (lib/module-kind.ts). A legacy
// module has no name there. Consumers: the module editor's choose and post-preview pages, the module picker and
// sidebar cards, the thumbnails. Cases: choose.test.tsx.
import { digSiteIcon } from "./dig-site-icon";
import { htmlPackageIcon } from "./html-package-icon";
import { sayItIcon } from "./say-it-icon";
import { alefBetWheelIcon, shoreshWheelIcon } from "./wheel-icons";

export type ModuleKindSlug =
  | "cover"
  | "resource-cover"
  | "flashcards"
  | "matching"
  | "memory"
  | "poster"
  | "tapping-board"
  | "tracing"
  | "video"
  | "embed"
  | "card-quiz"
  | "drag-drop"
  | "find-answer"
  | "word-puzzles"
  | "html-package"
  | "alef-bet-wheel"
  | "shoresh-wheel"
  | "dig-site"
  | "say-it";

export const STR_MODULE_DISPLAY_NAME: Readonly<Record<ModuleKindSlug, string>> = {
  cover: "Cover",
  "resource-cover": "Cover",
  flashcards: "Flashcards",
  matching: "Matching",
  memory: "Memory Game",
  poster: "Talking Poster",
  "tapping-board": "Listen & Learn",
  tracing: "Tracing",
  video: "Video Player",
  embed: "Embed It",
  "card-quiz": "Multiple Choice",
  "drag-drop": "Drag & Drop",
  "find-answer": "Answer This",
  "word-puzzles": "Word Puzzles",
  "html-package": "Custom Activity",
  "alef-bet-wheel": "Alef-Bet Wheel",
  "shoresh-wheel": "Shoresh Wheel",
  "dig-site": "Dig Site",
  "say-it": "Say It",
};

/** The covers have no choose page. */
export const STR_MODULE_CHOOSE_HEADER: Readonly<Record<ModuleKindSlug, string>> = {
  cover: "",
  "resource-cover": "",
  flashcards: "Create a set of Flashcards",
  matching: "Create a Matching Game",
  memory: "Create a Memory Game",
  "card-quiz": "Create a Multiple Choice activity",
  "tapping-board": "Create a Listen & Learn activity",
  poster: "Create a Talking Poster",
  "drag-drop": "Create a Drag & Drop activity",
  tracing: "Create a Tracing activity",
  video: "Create a Video activity",
  embed: "Create an Embed activity",
  "find-answer": "Create an Answer This activity",
  "word-puzzles": "Create a Word Puzzle",
  "html-package": "Create a Custom Activity",
  "alef-bet-wheel": "Create an Alef-Bet Wheel",
  "shoresh-wheel": "Create a Shoresh Wheel",
  "dig-site": "Create a Dig Site",
  "say-it": "Create a Say It activity",
};

/** The names by any kind id; undefined for "legacy", which the interface showed as nothing. */
export function moduleKindText(names: Readonly<Record<ModuleKindSlug, string>>, kind: string): string | undefined {
  return Object.entries(names).find(([slug]) => slug === kind)?.[1];
}

/**
 * The icon to show while a module's own picker and sidebar icons are not on the CDN: Word Puzzles uses the icons of
 * Answer This (elements/src/module/_common/types.ts:83-92), and a Custom Activity, the two wheels, a Dig Site and a Say It have
 * their own here.
 */
export function moduleIconFallback(path: string): string | null {
  if (path.includes("/html-package")) return htmlPackageIcon(path);
  if (path.includes("/alef-bet-wheel")) return alefBetWheelIcon(path);
  if (path.includes("/shoresh-wheel")) return shoreshWheelIcon(path);
  if (path.includes("/dig-site")) return digSiteIcon(path);
  if (path.includes("/say-it")) return sayItIcon(path);
  return path.includes("/word-puzzles") ? path.replace("/word-puzzles", "/find-answer") : null;
}

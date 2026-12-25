// Finding a picture: in Jigzi's library or on the student's own device
// (frontend/apps/crates/entry/kids/src/kidzone/studio/pictures.rs:22-57).
//
// Consumers: actions.ts and picture-window.tsx here, the studio's state. Cases: pictures.test.tsx.
import type { Image } from "../../../../contract/index";
import { createMutable, type Mutable } from "../../../../lib/mutable";

export interface Found {
  /** The words that these are for: the box may say something else by now */
  readonly words: string;
  readonly pictures: Mutable<readonly Image[]>;
}

export type Search = { readonly type: "Looking" } | { readonly type: "Failed" } | { readonly type: "Done"; readonly found: Found };

export interface Picker {
  /** What to do with the picture that's chosen */
  readonly choose: (image: Image) => void;
  readonly words: Mutable<string>;
  readonly search: Mutable<Search>;
  /** The next page, if there is one */
  readonly nextPage: Mutable<number | null>;
  /** Bringing a picture in */
  readonly busy: Mutable<boolean>;
  readonly error: Mutable<string | null>;
}

export function createPicker(words: string, choose: (image: Image) => void): Picker {
  return {
    choose,
    words: createMutable(words),
    search: createMutable<Search>({ type: "Looking" }),
    nextPage: createMutable<number | null>(null),
    busy: createMutable(false),
    error: createMutable<string | null>(null),
  };
}

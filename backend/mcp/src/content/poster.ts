// The cover of a JIG, and posters: texts and pictures to look at.
import * as z from "zod/v4";
import type { CoverNext, PosterMode, PosterNext } from "../../../../frontend/src/contract/index";
import { coverBodyExt } from "../../../../frontend/src/lib/module-body/cover";
import { posterBodyExt } from "../../../../frontend/src/lib/module-body/poster";
import { PAGE_FIELDS, readPage, writePage } from "./design";
import { defineKind, modeNames, namesOf } from "./kind";

const COVER_NEXT = { auto: "Auto", "after-recording": "AfterAudio", "click-next": "ClickNext" } as const satisfies Record<string, CoverNext>;
const POSTER_NEXT = { "after-recording": "AfterAudio", "click-next": "ClickNext" } as const satisfies Record<string, PosterNext>;
const coverNext = namesOf<keyof typeof COVER_NEXT, CoverNext>(COVER_NEXT);
const posterNext = namesOf<keyof typeof POSTER_NEXT, PosterNext>(POSTER_NEXT);
const posterModes = modeNames<PosterMode>(posterBodyExt.modes);

export const cover = defineKind({
  ext: coverBodyExt,
  schema: z.strictObject({ ...PAGE_FIELDS, next: coverNext.schema.optional() }),
  modeOf: () => null,
  apply: async (content, input, isNew, jig) => {
    await writePage(content, input, isNew, jig);
    if (input.next !== undefined) content.play_settings.next = COVER_NEXT[input.next];
  },
  read: async (content, jig) => ({
    ...(await readPage(content, jig)),
    next: coverNext.name(content.play_settings.next),
  }),
});

export const poster = defineKind({
  ext: posterBodyExt,
  schema: z.strictObject({ ...PAGE_FIELDS, mode: posterModes.schema.optional(), next: posterNext.schema.optional() }),
  modeOf: ({ mode }) => posterModes.mode(mode, "Poster"),
  apply: async (content, input, isNew, jig) => {
    content.mode = posterModes.mode(input.mode, content.mode);
    await writePage(content, input, isNew, jig);
    if (input.next !== undefined) content.play_settings.next = POSTER_NEXT[input.next];
  },
  read: async (content, jig) => ({
    ...(await readPage(content, jig)),
    mode: posterBodyExt.modes.asStrId(content.mode),
    next: posterNext.name(content.play_settings.next),
  }),
});

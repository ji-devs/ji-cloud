// Looking for pictures and bringing one in (frontend/apps/crates/entry/kids/src/kidzone/studio/pictures.rs:44-137).
//
// Consumers: picture-window.tsx here, and the editors, which open it. Cases: pictures.test.tsx.
import type { Image, Result } from "../../../../contract/index";
import { rethrowIfCrash } from "../../../../lib/crash";
import { createMutable } from "../../../../lib/mutable";
import { libraryPictures, uploadPicture, type Refusal } from "../../kidzone/api";
import { spawn } from "../../kidzone/spawn";
import { change, type Studio } from "../state";
import { shrink } from "./shrink";
import { createPicker, type Found, type Picker, type Search } from "./state";

const STR_FAILED = "That didn’t work. Check the internet and try again.";
const STR_SIGNED_OUT = "You were signed out. Tell your teacher.";
const STR_NOT_A_PICTURE = "That one can’t be used. Try another picture.";

const failureText = (refusal: Refusal): string => (refusal === "Wrong" ? STR_SIGNED_OUT : STR_FAILED);

/** Opens the window over the studio, looking for `words`. */
export function openPicker(studio: Studio, words: string, choose: (image: Image) => void): void {
  const picker = createPicker(words, choose);
  searchPictures(picker);
  studio.window.set({ type: "Picture", picker });
}

export function searchPictures(picker: Picker): void {
  const words = picker.words.get();
  const looking: Search = { type: "Looking" };
  picker.search.set(looking);
  picker.nextPage.set(null);
  picker.error.set(null);
  void libraryPictures(words, 0).then((answer) => {
    // Something else was looked for meanwhile
    if (picker.search.get() !== looking) return;
    if (answer.ok) {
      const { pictures, pages } = answer.value;
      picker.nextPage.set(pages > 1 ? 1 : null);
      picker.search.set({ type: "Done", found: { words, pictures: createMutable<readonly Image[]>(pictures) } });
    } else {
      picker.error.set(failureText(answer.error));
      picker.search.set({ type: "Failed" });
    }
  });
}

/** Adds the next page of Jigzi's pictures to the ones that are there. */
export function showMore(picker: Picker, found: Found): void {
  const page = picker.nextPage.replace(null);
  if (page === null) return;
  picker.error.set(null);
  void libraryPictures(found.words, page).then((answer) => {
    // Something else was looked for meanwhile
    const now = picker.search.get();
    if (now.type !== "Done" || now.found !== found) return;
    if (answer.ok) {
      const { pictures, pages } = answer.value;
      found.pictures.set([...found.pictures.get(), ...pictures]);
      picker.nextPage.set(page + 1 < pages ? page + 1 : null);
    } else {
      picker.error.set(failureText(answer.error));
      picker.nextPage.set(page);
    }
  });
}

/** A picture of the student's own. */
export function takeFile(picker: Picker, studio: Studio, file: File): void {
  bringIn(picker, studio, async () => {
    const picture = await shrunk(file);
    if (picture === undefined) return { ok: false, error: STR_NOT_A_PICTURE };
    const answer = await uploadPicture(picture);
    if (answer.ok) return answer;
    return { ok: false, error: answer.error === "NotUsable" ? STR_NOT_A_PICTURE : failureText(answer.error) };
  });
}

async function shrunk(file: File): Promise<Blob | undefined> {
  try {
    return await shrink(file);
  } catch (error) {
    rethrowIfCrash(error);
    return undefined;
  }
}

function bringIn(picker: Picker, studio: Studio, bring: () => Promise<Result<Image, string>>): void {
  if (picker.busy.replace(true)) return;
  picker.error.set(null);
  spawn(async () => {
    const picture = await bring();
    if (picture.ok) takePicture(picker, studio, picture.value);
    else picker.error.set(picture.error);
    picker.busy.set(false);
  });
}

/** Not after its window was closed, as with a picture that arrives late. */
export function takePicture(picker: Picker, studio: Studio, image: Image): void {
  const window = studio.window.get();
  if (window?.type !== "Picture" || window.picker !== picker) return;
  picker.choose(image);
  change(studio);
  studio.window.set(null);
}

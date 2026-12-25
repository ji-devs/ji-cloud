// Looking for pictures and bringing one in (frontend/apps/crates/entry/kids/src/kidzone/studio/pictures.rs:44-137).
//
// Consumers: picture-window.tsx here, and the editors, which open it. Cases: pictures.test.tsx.
import type { Image, Result } from "../../../../contract/index";
import { rethrowIfCrash } from "../../../../lib/crash";
import { createMutable } from "../../../../lib/mutable";
import { libraryPictures, uploadPicture } from "../../kidzone/api";
import { change, holdStudio, type Studio } from "../state";
import { shrink } from "./shrink";
import { createPicker, type Found, type Picker } from "./state";

// Legacy behavior: a student who was signed out is told this as well
// (frontend/apps/crates/entry/kids/src/kidzone/studio/pictures.rs:25, PB-Q-kids-studio-08).
const STR_FAILED = "That didn’t work. Check the internet and try again.";
const STR_NOT_A_PICTURE = "That one can’t be used. Try another picture.";

/** Opens the window over the studio, looking for `words`. */
export function openPicker(studio: Studio, words: string, choose: (image: Image) => void): void {
  const picker = createPicker(words, choose);
  searchPictures(picker);
  studio.window.set({ type: "Picture", picker });
}

// Legacy behavior: the answer is dropped when the words were changed meanwhile, and the search goes on for ever
// (frontend/apps/crates/entry/kids/src/kidzone/studio/pictures.rs:67, PB-Q-kids-studio-04).
export function searchPictures(picker: Picker): void {
  const words = picker.words.get();
  picker.search.set({ type: "Looking" });
  picker.nextPage.set(null);
  picker.error.set(null);
  void libraryPictures(words, 0).then((answer) => {
    if (words !== picker.words.get()) return;
    if (answer.ok) {
      const { pictures, pages } = answer.value;
      picker.nextPage.set(pages > 1 ? 1 : null);
      picker.search.set({ type: "Done", found: { words, pictures: createMutable<readonly Image[]>(pictures) } });
    } else {
      picker.error.set(STR_FAILED);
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
      picker.error.set(STR_FAILED);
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
    return { ok: false, error: answer.error === "NotUsable" ? STR_NOT_A_PICTURE : STR_FAILED };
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
  void holdStudio(studio, async () => {
    const picture = await bring();
    if (picture.ok) takePicture(picker, studio, picture.value);
    else picker.error.set(picture.error);
    picker.busy.set(false);
  });
}

// Legacy behavior: a picture that arrives after the window was closed is used all the same, and closes the window that
// is open then (frontend/apps/crates/entry/kids/src/kidzone/studio/pictures.rs:133, PB-Q-kids-studio-05).
export function takePicture(picker: Picker, studio: Studio, image: Image): void {
  picker.choose(image);
  change(studio);
  studio.window.set(null);
}

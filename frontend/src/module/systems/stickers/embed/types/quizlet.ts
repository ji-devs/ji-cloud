// Quizlet sets (components/src/stickers/embed/types/quizlet.rs). Cases: types.test.ts.
import { shareLinkParser } from "./url";

export const QUIZLET_URL = shareLinkParser({
  shareUrlBase: "https://quizlet.com/",
  idLength: 9,
  id: /^[0-9]{9}$/,
  invalid: "Not a valid Quizlet url",
});

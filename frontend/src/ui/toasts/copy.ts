// Copies a text and says whether it worked.
//
// Consumers: pages/classroom. Cases: copy.test.ts.
import { writeText } from "../../lib/clipboard";
import { error, success } from "./toasts";

const STR_NOT_COPIED = "Your browser didn’t allow copying. Please select the text and copy it yourself.";

/** `copied` is the message once the text is on the clipboard. */
export async function copyWithToast(value: string, copied: string): Promise<void> {
  if (await writeText(value)) success(copied);
  else error(STR_NOT_COPIED);
}

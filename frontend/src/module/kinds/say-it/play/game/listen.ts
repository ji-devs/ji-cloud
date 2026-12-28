// Asks the API what a recording says.
//
// The recording goes to the speech service and is kept nowhere. The API says 501 where nobody listens: the activity is
// hidden for this person, or the service is not set up.
// Consumers: ./state.ts. Cases: ./state.test.ts.
import { isAborted } from "../../../../../contract/index";
import { api } from "../../../../../lib/api";
import { languageOf } from "../../common/texts";

/** What was heard, which can be nothing; undefined when it could not be checked. `text` is what the student was asked to say. */
export async function whatWasHeard(recording: File, text: string, signal: AbortSignal): Promise<string | undefined> {
  const answer = await api.uploadFileWithAuthAbortable("say_it.Listen", {}, recording, { language: languageOf(text) }, signal);
  return !isAborted(answer) && answer.result.ok ? answer.result.value.heard : undefined;
}

// The JSON files of the legacy host (awsm_web's fetch_url(..).json_from_str()).
//
// Consumers: state.ts (the slide), ../debug.ts (the game). Cases: slide.test.ts.
import type { Result } from "../../../../contract/index";
import { rethrowIfCrash } from "../../../../lib/crash";

/** The parsed body. The status is not looked at: the body of an error answer is just not the file. */
export async function fetchJson(url: string): Promise<Result<unknown, unknown>> {
  try {
    const response = await fetch(url);
    const value: unknown = JSON.parse(await response.text());
    return { ok: true, value };
  } catch (error) {
    rethrowIfCrash(error);
    return { ok: false, error };
  }
}

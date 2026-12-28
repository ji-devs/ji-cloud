// What the checks of Custom Activities cost today, and the way to their limits.
//
// Consumers: custom-activities.tsx. Cases: custom-activities.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { HtmlPackageLimitsResponse } from "../../../contract/index";
import { createAsyncLoader } from "../../../lib/async-loader";
import { createMutable } from "../../../lib/mutable";
import { fetchErrorMessage } from "../../../ui/toasts/toasts";
import { SpentToday } from "../spent-today";
import page from "../search-settings/search-settings.module.css";
import { whole } from "../whole-answer";

const STR_HEADING = "Limits";
const STR_HINT = "Each upload gets a safety check by an AI, which usually costs a few cents.";
const STR_LOADING = "Loading…";
const STR_LOAD_FAILED = "Couldn't load what was spent: ";

const isLimits = ({ limits, recentCostMicroUsd }: Partial<HtmlPackageLimitsResponse>): boolean => typeof limits === "object" && typeof recentCostMicroUsd === "number";

export function DailyLimits(): JSX.Element {
  const loaded = createMutable<HtmlPackageLimitsResponse | null>(null);
  const error = createMutable<string | null>(null);
  createAsyncLoader().load(async (run, client) => {
    const answer = whole(await run(client.withAuth("html_package.GetLimits", {})), isLimits);
    if (answer.ok) loaded.set(answer.value);
    else error.set(STR_LOAD_FAILED + fetchErrorMessage(answer.error));
  });
  return (
    <section class={page["section"]} data-testid="customActivities.limits">
      <h2 class={page["heading"]}>{STR_HEADING}</h2>
      <p class={[page["text"], page["hint"]]}>{STR_HINT}</p>
      <Show when={loaded.signal()} fallback={<Show when={error.signal() === null}><p class={page["text"]}>{STR_LOADING}</p></Show>}>
        {(answer) => <SpentToday microUsd={answer().recentCostMicroUsd} mostDollars={answer().limits.maxTotalDollars} />}
      </Show>
      <Show when={error.signal()}>
        {(message) => (
          <p class={[page["text"], page["error"]]} role="alert">
            {message()}
          </p>
        )}
      </Show>
    </section>
  );
}

// The limits of a day: how many Custom Activities one person can upload, and what the checks may cost.
//
// Consumers: custom-activities.tsx. Cases: custom-activities.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { HtmlPackageLimits, HtmlPackageLimitsResponse } from "../../../contract/index";
import { createAsyncLoader } from "../../../lib/async-loader";
import { onCapture } from "../../../lib/listen";
import { createMutable } from "../../../lib/mutable";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { fetchErrorMessage, success } from "../../../ui/toasts/toasts";
import { dollars } from "../image-generation/models";
import { LimitField, parseLimit, STR_NO_LIMIT } from "../limit-field";
import page from "../search-settings/search-settings.module.css";
import { whole } from "../whole-answer";

const STR_HEADING = "Daily limits";
const STR_HINT = "Each upload gets a safety check by an AI, which usually costs a few cents. These limits count the last 24 hours. Admins have no limits, except through an AI app.";
const STR_UPLOADS = "Uploads per person";
const STR_UPLOADS_HINT = "Leave empty for no limit. The source of an activity counts separately.";
const STR_USER_BUDGET = "Safety checks per person, in dollars";
const STR_TOTAL_BUDGET = "Safety checks for everybody, in dollars";
const STR_SPENT = "Spent in the last 24 hours: about ";
const STR_BAD_NUMBER = "Use whole numbers, up to 100,000 uploads and 10,000 dollars.";
const STR_SAVE = "Save";
const STR_SAVING = "Saving…";
const STR_LOADING = "Loading…";
const STR_SAVED = "Daily limits saved";
const STR_LOAD_FAILED = "Couldn't load the daily limits: ";
const STR_SAVE_FAILED = "Couldn't save the daily limits: ";

/** MAX_UPLOAD_LIMIT and MAX_DOLLAR_LIMIT (shared/rust/src/domain/html_package.rs). */
const MAX_UPLOADS = 100_000;
const MAX_DOLLARS = 10_000;

const isLimits = ({ limits, recentCostMicroUsd }: Partial<HtmlPackageLimitsResponse>): boolean => typeof limits === "object" && typeof recentCostMicroUsd === "number";

export function DailyLimits(): JSX.Element {
  const saved = createMutable<HtmlPackageLimitsResponse | null>(null);
  const uploads = createMutable("");
  const userDollars = createMutable("");
  const totalDollars = createMutable("");
  const error = createMutable<string | null>(null);
  const isSaving = createMutable(false);

  const show = (answer: HtmlPackageLimitsResponse): void => {
    saved.set(answer);
    uploads.set(answer.limits.maxUploads === null ? "" : String(answer.limits.maxUploads));
    userDollars.set(String(answer.limits.maxUserDollars));
    totalDollars.set(String(answer.limits.maxTotalDollars));
  };
  /** What is typed, or null if a part of it can't be saved. */
  const typed = (): HtmlPackageLimits | null => {
    const isUnlimited = uploads.signal().trim() === "";
    const maxUploads = parseLimit(uploads.signal(), MAX_UPLOADS);
    const maxUserDollars = parseLimit(userDollars.signal(), MAX_DOLLARS);
    const maxTotalDollars = parseLimit(totalDollars.signal(), MAX_DOLLARS);
    if ((maxUploads === null && !isUnlimited) || maxUserDollars === null || maxTotalDollars === null) return null;
    return { maxUploads, maxUserDollars, maxTotalDollars };
  };
  const isChanged = (): boolean => {
    const [now, before] = [typed(), saved.signal()?.limits];
    return now !== null && before !== undefined && (now.maxUploads !== before.maxUploads || now.maxUserDollars !== before.maxUserDollars || now.maxTotalDollars !== before.maxTotalDollars);
  };

  createAsyncLoader().load(async (run, client) => {
    const answer = whole(await run(client.withAuth("html_package.GetLimits", {})), isLimits);
    if (answer.ok) show(answer.value);
    else error.set(STR_LOAD_FAILED + fetchErrorMessage(answer.error));
  });
  const save = (): void => {
    const limits = typed();
    if (limits === null || isSaving.replace(true)) return;
    error.set(null);
    createAsyncLoader().load(async (run, client) => {
      const answer = whole(await run(client.withAuth("html_package.UpdateLimits", {}, limits)), isLimits);
      if (answer.ok) {
        show(answer.value);
        success(STR_SAVED);
      } else {
        error.set(STR_SAVE_FAILED + fetchErrorMessage(answer.error));
      }
      isSaving.set(false);
    });
  };

  return (
    <section class={page["section"]} data-testid="customActivities.limits">
      <h2 class={page["heading"]}>{STR_HEADING}</h2>
      <p class={[page["text"], page["hint"]]}>{STR_HINT}</p>
      <Show when={saved.signal()} fallback={<Show when={error.signal() === null}><p class={page["text"]}>{STR_LOADING}</p></Show>}>
        {(answer) => (
          <>
            <LimitField label={STR_UPLOADS} value={uploads} placeholder={STR_NO_LIMIT} />
            <p class={[page["text"], page["hint"]]}>{STR_UPLOADS_HINT}</p>
            <LimitField label={STR_USER_BUDGET} value={userDollars} />
            <LimitField label={STR_TOTAL_BUDGET} value={totalDollars} />
            <p class={[page["text"], page["hint"]]}>{STR_SPENT + dollars(answer().recentCostMicroUsd)}</p>
            <Show when={typed() === null}>
              <p class={[page["text"], page["error"]]}>{STR_BAD_NUMBER}</p>
            </Show>
            <ButtonRect color="blue" disabled={isSaving.signal() || !isChanged()} host={{ ref: onCapture("click", save) }}>
              {isSaving.signal() ? STR_SAVING : STR_SAVE}
            </ButtonRect>
          </>
        )}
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

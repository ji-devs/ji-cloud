// What the admin typed for each limit, and saving what changed.
// Consumer: limits.tsx. Cases: limits.test.tsx.
import type { AdminLimit, LimitChange } from "../../../contract/index";
import { createAsyncLoader } from "../../../lib/async-loader";
import { createMutable, type Mutable } from "../../../lib/mutable";
import { fetchErrorMessage, success } from "../../../ui/toasts/toasts";
import { isLimits, whole } from "../whole-answer";

const STR_LOAD_FAILED = "Couldn't load the limits: ";
const STR_SAVE_FAILED = "Couldn't save the limits: ";
const STR_SAVED = "Limits saved";

/** One limit on the page. */
export interface Row {
  /** As the server last said. */
  readonly saved: Mutable<AdminLimit>;
  readonly typed: Mutable<string>;
}

export interface LimitsState {
  /** Undefined until loaded. */
  readonly rows: Mutable<readonly Row[] | undefined>;
  readonly error: Mutable<string | undefined>;
  readonly isSaving: Mutable<boolean>;
}

export function createLimitsState(): LimitsState {
  return {
    rows: createMutable<readonly Row[] | undefined>(undefined),
    error: createMutable<string | undefined>(undefined),
    isSaving: createMutable(false),
  };
}

const textOf = ({ value }: AdminLimit): string => (value === null ? "" : value.toLocaleString("en-US"));

/** The value that `typed` stands for, where null is no limit; undefined for one that the limit can't have. */
function readValue(typed: string, { lowest, highest, canBeUnlimited }: AdminLimit): number | null | undefined {
  const digits = typed.trim().replaceAll(",", "");
  if (digits === "") return canBeUnlimited ? null : undefined;
  const value = Number(digits);
  return /^[0-9]+$/.test(digits) && value >= lowest && value <= highest ? value : undefined;
}

/** Tracked: undefined when what is typed can't be saved. */
export const typedValue = ({ saved, typed }: Row): number | null | undefined => readValue(typed.signal(), saved.signal());

/** Tracked: the rows that aren't as they were saved. */
export const changedRows = (state: LimitsState): readonly Row[] => (state.rows.signal() ?? []).filter((row) => typedValue(row) !== row.saved.signal().value);

export function undo(state: LimitsState): void {
  for (const { saved, typed } of state.rows.get() ?? []) typed.setNeq(textOf(saved.get()));
  state.error.setNeq(undefined);
}

export function load(state: LimitsState): void {
  createAsyncLoader().load(async (run, client) => {
    const answer = whole(await run(client.withAuth("limits.AdminGet", {})), isLimits);
    if (answer.ok) state.rows.set(answer.value.limits.map((limit) => ({ saved: createMutable(limit), typed: createMutable(textOf(limit)) })));
    else state.error.set(STR_LOAD_FAILED + fetchErrorMessage(answer.error));
  });
}

export function save(state: LimitsState): void {
  const rows = state.rows.get() ?? [];
  const limits: LimitChange[] = [];
  for (const { saved, typed } of rows) {
    const { name, value: before } = saved.get();
    const value = readValue(typed.get(), saved.get());
    if (value === undefined) return;
    if (value !== before) limits.push({ name, value });
  }
  if (limits.length === 0 || state.isSaving.replace(true)) return;
  state.error.set(undefined);
  createAsyncLoader().load(async (run, client) => {
    const answer = whole(await run(client.withAuth("limits.AdminUpdate", {}, { limits })), isLimits);
    if (answer.ok) {
      for (const row of rows) take(row, answer.value.limits, limits);
      success(STR_SAVED);
    } else {
      state.error.set(STR_SAVE_FAILED + fetchErrorMessage(answer.error));
    }
    state.isSaving.set(false);
  });
}

/** What the server says of `row` now. What was typed while it saved stays. */
function take({ saved, typed }: Row, answered: readonly AdminLimit[], sent: readonly LimitChange[]): void {
  const before = saved.get();
  const now = answered.find(({ name }) => name === before.name);
  if (now === undefined) return;
  const change = sent.find(({ name }) => name === before.name);
  const isUntouched = readValue(typed.get(), before) === (change ?? before).value;
  saved.set(now);
  if (isUntouched) typed.setNeq(textOf(now));
}

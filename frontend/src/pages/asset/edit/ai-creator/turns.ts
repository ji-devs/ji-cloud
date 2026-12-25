// The turns of the AI Creator's chat: the start, sending a turn, what its answer changes, and the choices that are a turn
// of their own (frontend/apps/crates/entry/asset/edit/src/ai_creator/actions.rs:85-140,195-306,398-432,693-752).
//
// No request stops when the page goes away. Consumers: chat-view.tsx, the widgets, sources.ts, brief-edits.ts.
// Cases: chat.test.ts.
import type { AgeRangeId, AssessReviewBrief, ChatRequest, ChatResponse, ChatStep, ModuleKind } from "../../../../contract/index";
import { api } from "../../../../lib/api";
import { panic, REPANIC_MESSAGE } from "../../../../lib/crash";
import { NEW_JIG } from "../../../../lib/asset";
import { refreshUser } from "../../../../lib/auth";
import { replaceWith } from "../../../../lib/routes";
import { sideEffectStatusCode } from "../../../../lib/side-effect-status-code";
import { dialogLimit } from "../../../../ui/paywall-dialog/paywall-dialog";
import { activityLabel, STR_UNAVAILABLE } from "../edit/assess-review/requests";
import { defaultActivities, JIG_TYPE_ASSESS_REVIEW } from "./brief";
import { debugAges, debugAnswer, debugSuggestions } from "./debug";
import { greeting, stepLines, STR_JIG_LIMIT, STR_RATE_LIMITED, STR_TOPIC, todayLabel } from "./lines";
import { keepChat, pushAi, pushDivider, pushUser, setTag, syncSources, updateBrief, type AiCreatorState, type RowField } from "./state";

const STR_ASSESS_REVIEW = "Assess & Review";
const STR_SOMETHING_ELSE = "Something else";
const STR_CHANGE_SPLIT = "Change the split";
const STR_GENERAL_KNOWLEDGE = "Let AI add more from general knowledge";
const STR_ANOTHER_FILE = "Add another file";

/** init: the greeting, once. */
export function startChat(state: AiCreatorState): void {
  if (state.hasGreeted) return;
  state.hasGreeted = true;
  pushDivider(state, todayLabel(new Date()));
  pushAi(state, greeting(state.givenName), { kind: "TypeCards" });
  void loadLists(state);
}

/** restart_with: the plan of a build that was given up, with its brief. Without a brief the chat starts as a new one. */
// Legacy behavior: a brief that is started again loses its sources with the first answer, because the page has none to
// give it (ai_creator/actions.rs:107-119,316-318, PB-Q-ai-creator-02). Its difficulty and its language have no tag of their
// own (ai_creator/actions.rs:112-114, PB-Q-ai-creator-33).
export function restartChat(state: AiCreatorState, brief: AssessReviewBrief | null): void {
  if (brief === null) return;
  state.hasGreeted = true;
  pushDivider(state, todayLabel(new Date()));
  const fields: readonly RowField[] = ["jig_type", "topic", "age_group", "number_of_questions", "activities"];
  for (const field of fields) setTag(state, field, "chosen");
  state.tiles.set(brief.activities);
  state.brief.set(brief);
  void loadLists(state);
  send(state, "", { typed: false, show: false });
}

/** load_lists: the age groups, then the suggestions. */
// Legacy behavior: the first answer can come before the suggestions; its line is then the one without any, and stays
// (ai_creator/actions.rs:116-138,314-337, PB-Q-ai-creator-22).
async function loadLists(state: AiCreatorState): Promise<void> {
  if (state.debug) {
    state.ages.set(debugAges());
    state.suggestions.set(debugSuggestions(new Date()));
    return;
  }
  const metadata = await api.withAuth("meta.Get", {});
  if (metadata.ok) state.ages.set(metadata.value.age_ranges.map(({ id, display_name }) => ({ id, name: display_name })));
  const { result } = await api.withAuthStatus("ai_creator.Suggestions", {});
  if (result.ok) state.suggestions.set(result.value);
}

export interface TurnOptions {
  /** The text is the teacher's own words, for the AI to read. */
  readonly typed: boolean;
  /** Shows the text as a message of the teacher. */
  readonly show: boolean;
}

/** What an answer is compared with: the turn it belongs to. */
interface Turn extends TurnOptions {
  readonly request: ChatRequest;
  readonly step: ChatStep;
}

/** send: nothing while a turn is out. */
// Legacy behavior: a choice made while a turn is out still changes the brief, and that turn's answer then puts the brief
// back (ai_creator/actions.rs:179-200,275, PB-Q-ai-creator-09).
export function send(state: AiCreatorState, text: string, options: TurnOptions): void {
  if (state.pending.get()) return;
  if (options.show && text !== "") pushUser(state, text);
  if (state.lastTurn.isBorrowed) panic(REPANIC_MESSAGE);
  state.lastTurn.sent = { text, typed: options.typed };
  const request: ChatRequest = { brief: state.brief.get(), messages: [...state.history], user_text: text, typed: options.typed };
  const turn: Turn = { ...options, request, step: state.step.get() };
  state.pending.set(true);
  void run(state, turn);
}

/** "Try again" */
// Legacy behavior: it never sends anything. The borrow of the last turn lasts through the call of send, whose own borrow
// panics (ai_creator/actions.rs:204,238-243, PB-Q-ai-creator-01). Nothing gives the borrow back after a panic, so in a
// build that keeps the page no later turn is sent either (PB-Q-ai-creator-36).
export function retry(state: AiCreatorState): void {
  const { lastTurn } = state;
  if (lastTurn.sent === undefined) return;
  lastTurn.isBorrowed = true;
  send(state, lastTurn.sent.text, { typed: lastTurn.sent.typed, show: false });
  // Reached only while a turn is out.
  lastTurn.isBorrowed = false;
}

/**
 * create_jig: the first answer creates the JIG, and the chat goes on in its editor. Returns what to say when there is no JIG;
 * a 401 or 403 leaves the page.
 */
async function createJigOnce(state: AiCreatorState): Promise<string | undefined> {
  if (state.jigId !== null) return undefined;
  const { result, status } = await api.withAuthStatus("jig.Create", {}, NEW_JIG);
  if (result.ok) {
    state.jigId = result.value.id;
    keepChat(state);
    await refreshUser({ client: api });
    // Legacy behavior: also when the teacher has left for the studio meanwhile (ai_creator/actions.rs:247-279,
    // PB-T117-leave-during-first-answer). In place of the page without a JIG: "Back" would only make another one.
    replaceWith({ Asset: { Edit: { Jig: [result.value.id, "AiCreator"] } } });
    return undefined;
  }
  if (status === 402) {
    dialogLimit(STR_JIG_LIMIT);
    return STR_JIG_LIMIT;
  }
  await sideEffectStatusCode(status);
  return STR_UNAVAILABLE;
}

async function run(state: AiCreatorState, turn: Turn): Promise<void> {
  if (state.debug) {
    await Promise.resolve();
    state.pending.set(false);
    applyAnswer(state, turn, debugAnswer(turn.request));
    return;
  }
  const refusal = await createJigOnce(state);
  if (refusal !== undefined) {
    state.pending.set(false);
    pushAi(state, refusal, { kind: "Retry" });
    return;
  }
  const { result, status } = await api.withAuthStatus("ai_creator.Chat", {}, turn.request);
  // A 401 or 403 leaves the page, with the typing dots still there.
  if (!result.ok) await sideEffectStatusCode(status);
  state.pending.set(false);
  if (result.ok) applyAnswer(state, turn, result.value);
  else pushAi(state, status === 429 ? STR_RATE_LIMITED : STR_UNAVAILABLE, { kind: "Retry" });
}

/** What the AI read from typed text. */
function tagReadValues(state: AiCreatorState, before: AssessReviewBrief, after: AssessReviewBrief): void {
  const isSameList = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((value, at) => value === b[at]);
  const changed: readonly (readonly [RowField, boolean])[] = [
    ["topic", after.topic !== before.topic],
    ["age_group", !isSameList(after.age_ranges, before.age_ranges)],
    ["number_of_questions", after.question_count !== before.question_count],
    ["activities", !isSameList(after.activities, before.activities)],
    ["difficulty", after.difficulty !== before.difficulty],
    ["language", after.language !== before.language],
  ];
  for (const [field, hasChanged] of changed) if (hasChanged) setTag(state, field, "from chat");
}

/** apply */
// Legacy behavior: a topic set in the panel does not move the chat on to the age group, because the brief it is compared
// with has the topic already (ai_creator/actions.rs:284-289, PB-Q-ai-creator-03). Quick replies of the AI are a message of
// their own, so the widget of the step cannot be used (ai_creator/actions.rs:301-303, PB-Q-ai-creator-24).
function applyAnswer(state: AiCreatorState, turn: Turn, answer: ChatResponse): void {
  const before = turn.request.brief;
  if (turn.typed) tagReadValues(state, before, answer.brief);
  state.brief.set(answer.brief);
  // A source that was read while the turn was out is not in the answer.
  syncSources(state);
  state.missing.set(answer.missing);
  state.themePreview.set(answer.theme_preview);
  state.step.set(answer.step);
  if (answer.step === "Activities" && state.tiles.get().length === 0) state.tiles.set(defaultActivities());
  // Start has two lines: the topic, then the age group.
  const movedOn = answer.step !== turn.step || (answer.step === "Start" && (answer.brief.topic === null) !== (before.topic === null));
  const own = answer.assistant_text;
  if (!turn.typed && !turn.show && !movedOn && own === null) return;
  stepLines(answer, state.suggestions.get()).forEach(({ text, widget }, at) => pushAi(state, at === 0 && own !== null ? own : text, widget));
  if (answer.chips.length > 0 && own !== null) pushAi(state, "", { kind: "ModelChips", labels: answer.chips });
}

// ---------- choices ----------

const CHOICE: TurnOptions = { typed: false, show: true };

export function pickType(state: AiCreatorState): void {
  updateBrief(state, "jig_type", "chosen", { jig_type: JIG_TYPE_ASSESS_REVIEW });
  send(state, STR_ASSESS_REVIEW, CHOICE);
}

export function pickTopic(state: AiCreatorState, topic: string, label: string): void {
  updateBrief(state, "topic", "suggested", { topic });
  send(state, label, CHOICE);
}

/** "Something else": no turn, only the question. */
export function somethingElse(state: AiCreatorState): void {
  pushUser(state, STR_SOMETHING_ELSE);
  pushAi(state, STR_TOPIC);
}

export function pickAge(state: AiCreatorState, id: AgeRangeId, label: string): void {
  updateBrief(state, "age_group", "chosen", { age_ranges: [id] });
  send(state, label, CHOICE);
}

export function setCount(state: AiCreatorState, count: number): void {
  updateBrief(state, "number_of_questions", "chosen", { question_count: count });
  send(state, String(count), CHOICE);
}

export function toggleTile(state: AiCreatorState, kind: ModuleKind): void {
  state.tiles.update((tiles) => (tiles.includes(kind) ? tiles.filter((other) => other !== kind) : [...tiles, kind]));
}

export function applyActivities(state: AiCreatorState): void {
  const tiles = state.tiles.get();
  if (tiles.length === 0) return;
  updateBrief(state, "activities", "chosen", { activities: [...tiles] });
  send(state, `Use these ${tiles.length}: ${tiles.map(activityLabel).join(", ")}`, CHOICE);
}

export function changeSplit(state: AiCreatorState): void {
  state.tiles.set(state.brief.get().activities);
  updateBrief(state, "activities", "chosen", { activities: [] });
  send(state, STR_CHANGE_SPLIT, CHOICE);
}

export function allowGeneralKnowledge(state: AiCreatorState): void {
  updateBrief(state, "sources", "uploaded", { allow_general_knowledge: true });
  send(state, STR_GENERAL_KNOWLEDGE, CHOICE);
}

export function addAnotherFile(state: AiCreatorState): void {
  updateBrief(state, "sources", "uploaded", { sources_done: false });
  send(state, STR_ANOTHER_FILE, CHOICE);
}

// The turns of the AI Creator's chat: the start, sending a turn, what its answer changes, and the choices that are a turn
// of their own (frontend/apps/crates/entry/asset/edit/src/ai_creator/actions.rs:85-140,195-306,398-432,693-752).
//
// No request stops when the page goes away. Consumers: chat-view.tsx, the widgets, sources.ts, brief-edits.ts.
// Cases: chat.test.ts.
import type { AgeRangeId, AssessReviewBrief, ChatRequest, ChatResponse, ChatStep, ModuleKind } from "../../../../contract/index";
import { api } from "../../../../lib/api";
import { NEW_JIG } from "../../../../lib/asset";
import { refreshUser } from "../../../../lib/auth";
import { replaceWith } from "../../../../lib/routes";
import { createMutable } from "../../../../lib/mutable";
import { sideEffectStatusCode } from "../../../../lib/side-effect-status-code";
import { wait } from "../../../../lib/wait";
import { dialogLimit } from "../../../../ui/paywall-dialog/paywall-dialog";
import { activityLabel, STR_UNAVAILABLE } from "../edit/assess-review/requests";
import { defaultActivities, EMPTY_BRIEF, JIG_TYPE_ASSESS_REVIEW, missingFields, onlyOffered } from "./brief";
import { debugAges, debugAnswer, debugSuggestions } from "./debug";
import { greeting, plural, sourceKindText, stepLines, STR_JIG_LIMIT, STR_RATE_LIMITED, STR_TOPIC, todayLabel } from "./lines";
import { keepChat, pushAi, pushDivider, pushUser, setTag, syncSources, updateBrief, type AiCreatorState, type RowField, type Source, type SourceView, type Tag } from "./state";

const STR_ASSESS_REVIEW = "Assess & Review";
const STR_SOMETHING_ELSE = "Something else";
const STR_CHANGE_SPLIT = "Change the split";
const STR_GENERAL_KNOWLEDGE = "Let AI add more from general knowledge";
const STR_ANOTHER_FILE = "Add another file";

/** How long an answer waits for the suggestions. */
const LISTS_WAIT_MS = 3000;

/** init: the greeting, once. */
export function startChat(state: AiCreatorState): void {
  if (state.hasGreeted) return;
  state.hasGreeted = true;
  pushDivider(state, todayLabel(new Date()));
  pushAi(state, greeting(state.givenName), { kind: "TypeCards" });
  state.listsLoaded = loadLists(state);
}

/** restart_with: the plan of a build that was given up, with its brief. Without a brief the chat starts as a new one. */
export function restartChat(state: AiCreatorState, brief: AssessReviewBrief | null): void {
  if (brief === null) return;
  state.hasGreeted = true;
  pushDivider(state, todayLabel(new Date()));
  const fields: readonly RowField[] = ["jig_type", "topic", "age_group", "number_of_questions", "activities"];
  for (const field of fields) setTag(state, field, "chosen");
  if (brief.difficulty !== null) setTag(state, "difficulty", "chosen");
  if (brief.language !== EMPTY_BRIEF.language) setTag(state, "language", "chosen");
  state.tiles.set(onlyOffered(brief.activities));
  state.sources.set(sourcesOfBrief(brief));
  state.brief.set(brief);
  state.missing.set(missingFields(brief));
  state.listsLoaded = loadLists(state);
  send(state, "", { typed: false, show: false });
}

/** The material of a brief that is started again: the server still has it. */
function sourcesOfBrief(brief: AssessReviewBrief): readonly Source[] {
  return brief.sources.flatMap(({ name, kind, pages }, at) => {
    const id = brief.source_ids[at];
    const meta = pages === null ? sourceKindText(kind) : plural(pages, "page", "pages");
    return id === undefined ? [] : [{ kind, pdfBytes: 0, id, pages, view: createMutable<SourceView>({ name, meta, status: "read", error: "" }) }];
  });
}

/** load_lists: the age groups, then the suggestions. */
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
  /** The message is there already. */
  readonly isRetry?: boolean;
}

/** What an answer is compared with: the turn it belongs to. */
interface Turn extends TurnOptions {
  readonly request: ChatRequest;
  readonly step: ChatStep;
}

/** send: nothing while a turn is out. */
export function send(state: AiCreatorState, text: string, options: TurnOptions): void {
  if (state.pending.get()) return;
  if (options.show && options.isRetry !== true && text !== "") pushUser(state, text);
  state.lastTurn = { text, typed: options.typed, show: options.show };
  const request: ChatRequest = { brief: state.brief.get(), messages: [...state.history], user_text: text, typed: options.typed };
  const turn: Turn = { ...options, request, step: state.step.get() };
  state.pending.set(true);
  void run(state, turn);
}

/** "Try again" */
export function retry(state: AiCreatorState): void {
  const { lastTurn } = state;
  if (lastTurn !== undefined) send(state, lastTurn.text, { typed: lastTurn.typed, show: lastTurn.show, isRetry: true });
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
    // In place of the page without a JIG: "Back" would only make another one. Not when the teacher has left it meanwhile.
    if (state.isShown) replaceWith({ Asset: { Edit: { Jig: [result.value.id, "AiCreator"] } } });
    return undefined;
  }
  if (status === 402) {
    if (state.isShown) dialogLimit(STR_JIG_LIMIT);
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
  // The line about the topic names what the calendar suggests, which may come a moment later.
  else if (result.value.step === "Start" && result.value.brief.topic === null) await Promise.race([state.listsLoaded, wait(LISTS_WAIT_MS)]);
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
function applyAnswer(state: AiCreatorState, turn: Turn, answer: ChatResponse): void {
  const before = turn.request.brief;
  if (turn.typed) tagReadValues(state, before, answer.brief);
  state.brief.set(answer.brief);
  // A source that was read while the turn was out is not in the answer.
  syncSources(state);
  state.missing.set(answer.missing);
  state.step.set(answer.step);
  const isFirstChoice = state.tiles.get().length === 0;
  if (answer.step === "Activities" && isFirstChoice) state.tiles.set(defaultActivities());
  const hasTopic = answer.brief.topic !== null;
  const movedOn = answer.step !== turn.step || (answer.step === "Start" && hasTopic !== state.hadTopic);
  state.hadTopic = hasTopic;
  const own = answer.assistant_text;
  if (!turn.typed && !turn.show && !movedOn && own === null) return;
  const lines = stepLines(answer, state.suggestions.get(), isFirstChoice);
  lines.forEach(({ text, widget }, at) => {
    const hasReplies = own !== null && answer.chips.length > 0 && at === lines.length - 1;
    pushAi(state, at === 0 && own !== null ? own : text, hasReplies ? { kind: "ModelChips", labels: answer.chips, step: widget } : widget);
  });
}

// ---------- choices ----------

/** A change of the brief and the turn that tells the AI. Nothing while a turn is out: its answer would undo the change. */
export function choose(state: AiCreatorState, field: RowField, tag: Tag, change: Partial<AssessReviewBrief>, label: string): void {
  if (state.pending.get()) return;
  updateBrief(state, field, tag, change);
  send(state, label, { typed: false, show: true });
}

export function pickType(state: AiCreatorState): void {
  choose(state, "jig_type", "chosen", { jig_type: JIG_TYPE_ASSESS_REVIEW }, STR_ASSESS_REVIEW);
}

export function pickTopic(state: AiCreatorState, topic: string, label: string): void {
  choose(state, "topic", "suggested", { topic }, label);
}

/** "Something else": no turn, only the question. */
export function somethingElse(state: AiCreatorState): void {
  if (state.pending.get()) return;
  pushUser(state, STR_SOMETHING_ELSE);
  pushAi(state, STR_TOPIC);
}

export function pickAge(state: AiCreatorState, id: AgeRangeId, label: string): void {
  choose(state, "age_group", "chosen", { age_ranges: [id] }, label);
}

export function setCount(state: AiCreatorState, count: number): void {
  choose(state, "number_of_questions", "chosen", { question_count: count }, String(count));
}

export function toggleTile(state: AiCreatorState, kind: ModuleKind): void {
  state.tiles.update((tiles) => (tiles.includes(kind) ? tiles.filter((other) => other !== kind) : [...tiles, kind]));
}

export function applyActivities(state: AiCreatorState): void {
  const tiles = state.tiles.get();
  if (tiles.length === 0) return;
  choose(state, "activities", "chosen", { activities: [...tiles] }, `Use these ${tiles.length}: ${tiles.map(activityLabel).join(", ")}`);
}

export function changeSplit(state: AiCreatorState): void {
  if (state.pending.get()) return;
  state.tiles.set(onlyOffered(state.brief.get().activities));
  choose(state, "activities", "chosen", { activities: [] }, STR_CHANGE_SPLIT);
}

export function allowGeneralKnowledge(state: AiCreatorState): void {
  choose(state, "sources", "uploaded", { allow_general_knowledge: true }, STR_GENERAL_KNOWLEDGE);
}

export function addAnotherFile(state: AiCreatorState): void {
  choose(state, "sources", "uploaded", { sources_done: false }, STR_ANOTHER_FILE);
}

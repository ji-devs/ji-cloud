// A row of the question bank: a question with its actions, or the form that edits it; and the row with the voiceover
// recorder under it (elements/src/entry/asset/edit/assess-review/bank.ts, renderRow and renderVoiceover). Consumer: question-bank-page.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { emitted, routedMemo } from "../../../../../lib/routed";
import { MAX_ANSWER_CHARS, MAX_QUESTION_CHARS } from "../../../../../lib/assess-review";
import type { BankRow, QuestionAnswer } from "./question-bank";
import styles from "./question-bank.module.css";

const STR_QUESTION = "Question";
const STR_ANSWER = "Answer";
const STR_DONE = "Done";
const STR_CANCEL = "Cancel";
const STR_DELETE = "Delete";
const STR_FROM = "From: ";
const STR_TOO_LONG = "Too long for the cards. Shorten it with ✎ or ↻.";
const STR_VOICEOVER = "Voiceover: read this question aloud in your own voice";
const STR_RECORD_VOICEOVER = "Record a voiceover";
const STR_RECORD_VOICEOVER_ICON = "🎤";
const STR_HAS_VOICEOVER = "Voiceover recorded: listen or change it";
const STR_HAS_VOICEOVER_ICON = "🔊";
const STR_ACCEPT = "Accept";
const STR_REJECT = "Reject";
const STR_REGENERATE = "Write a new question";
const STR_REGENERATE_ICON = "↻";
const STR_EDIT = "Edit";
const STR_EDIT_ICON = "✎";

export interface QuestionBankRowProps {
  readonly row: BankRow;
  readonly number: number;
  readonly editing: boolean;
  readonly busy: boolean;
  /** Whether the voiceover recorder shows under the row. */
  readonly voiceoverOpen: boolean;
  readonly onEdit: () => void;
  readonly onCancelEdit: () => void;
  readonly onSave: (edited: QuestionAnswer) => void;
  readonly onDelete: () => void;
  readonly onRegenerate: () => void;
  readonly onVoiceover: () => void;
  readonly onAnswer: (answer: "accept" | "reject") => void;
}

export function QuestionBankRow(props: QuestionBankRowProps): JSX.Element {
  // Memos, so that a new row object with the same texts does not write the fields again over what is typed in them.
  const savedQuestion = routedMemo(() => props.row.question);
  const savedAnswer = routedMemo(() => props.row.answer);
  let question: HTMLInputElement | undefined;
  let answer: HTMLInputElement | undefined;
  const submit = (event: SubmitEvent): void => {
    event.preventDefault();
    const edited = { question: question?.value.trim() ?? "", answer: answer?.value.trim() ?? "" };
    if (edited.question !== "" && edited.answer !== "") props.onSave(edited);
  };
  const proposal = () => props.row.proposal;
  const isRecorded = () => props.row.audio !== null;
  const shown = (): QuestionAnswer => proposal() ?? props.row;
  /** The text a proposal would replace. */
  const Replaced = (of: { readonly field: keyof QuestionAnswer }): JSX.Element => (
    <Show when={shown()[of.field] !== props.row[of.field]}>
      <div class={styles["old"]} dir="auto">
        {props.row[of.field]}
      </div>
    </Show>
  );
  return (
    <Show
      when={props.editing}
      fallback={
        <tr class={proposal() === null ? undefined : styles["proposal"]}>
          <td class={styles["num"]}>{props.number}</td>
          <td>
            <div dir="auto">{shown().question}</div>
            <Replaced field="question" />
            <Show when={props.row.tooLong}>
              <div class={styles["tooLong"]}>{STR_TOO_LONG}</div>
            </Show>
            <Show when={props.row.sourceRef}>
              <div class={styles["from"]}>
                {STR_FROM}
                {props.row.sourceRef}
              </div>
            </Show>
          </td>
          <td>
            <div class={styles["answer"]} dir="auto">
              {shown().answer}
            </div>
            <Replaced field="answer" />
          </td>
          <td>
            <div class={styles["chips"]}>
              <For each={props.row.fits}>{({ label, fits }) => <span class={[styles["chip"], fits ? undefined : styles["no"]]}>{label}</span>}</For>
            </div>
          </td>
          <td>
            <div class={styles["rowActions"]}>
              <Show
                when={proposal() !== null}
                fallback={
                  <>
                    <button form="" class={styles["icon"]} title={STR_REGENERATE} disabled={props.busy} onClick={() => props.onRegenerate()}>
                      {STR_REGENERATE_ICON}
                    </button>
                    <button
                      form=""
                      class={[styles["icon"], isRecorded() ? styles["recorded"] : undefined, props.voiceoverOpen ? styles["on"] : undefined]}
                      title={isRecorded() ? STR_HAS_VOICEOVER : STR_RECORD_VOICEOVER}
                      aria-expanded={props.voiceoverOpen ? "true" : "false"}
                      onClick={() => props.onVoiceover()}
                    >
                      {isRecorded() ? STR_HAS_VOICEOVER_ICON : STR_RECORD_VOICEOVER_ICON}
                    </button>
                    <button form="" class={styles["icon"]} title={STR_EDIT} onClick={() => props.onEdit()}>
                      {STR_EDIT_ICON}
                    </button>
                  </>
                }
              >
                <button form="" class={styles["small"]} onClick={() => props.onAnswer("accept")}>
                  {STR_ACCEPT}
                </button>
                <button form="" class={[styles["small"], styles["light"]]} onClick={() => props.onAnswer("reject")}>
                  {STR_REJECT}
                </button>
              </Show>
            </div>
          </td>
        </tr>
      }
    >
      <tr>
        <td class={styles["num"]}>{props.number}</td>
        <td colspan="4">
          <form data-shadow class={styles["edit"]} onSubmit={submit}>
            <input data-shadow ref={(input) => { question = input; }} dir="auto" maxlength={MAX_QUESTION_CHARS} placeholder={STR_QUESTION} value={emitted(savedQuestion)} />
            <input
              data-shadow
              ref={(input) => { answer = input; }}
              dir="auto"
              maxlength={MAX_ANSWER_CHARS}
              placeholder={STR_ANSWER}
              value={emitted(savedAnswer)}
              style={{ "margin-top": "6px" }}
            />
            <div class={styles["editActions"]}>
              <button class={styles["small"]} type="submit">
                {STR_DONE}
              </button>
              <button class={[styles["small"], styles["light"]]} type="button" onClick={() => props.onCancelEdit()}>
                {STR_CANCEL}
              </button>
              <button class={[styles["small"], styles["danger"]]} type="button" onClick={() => props.onDelete()}>
                {STR_DELETE}
              </button>
            </div>
          </form>
        </td>
      </tr>
    </Show>
  );
}

export interface VoiceoverRowProps {
  readonly recorder: JSX.Element;
}

export function VoiceoverRow(props: VoiceoverRowProps): JSX.Element {
  return (
    <tr class={styles["voiceover"]}>
      <td />
      <td colspan="4">
        <div class={styles["voiceoverTitle"]}>{STR_VOICEOVER}</div>
        <span class={styles["slotVoiceover"]}>{props.recorder}</span>
      </td>
    </tr>
  );
}

// The question bank page, and the check of a build's questions in the AI Creator's panel (frontend/apps/crates/entry/asset/edit/src/edit/assess_review.rs:625-738 and
// elements/src/entry/asset/edit/assess-review/bank.ts). Consumers: ../edit-main.tsx, ../ai-panel/ai-panel.tsx. Cases: assess-review.test.ts,
// question-bank-page.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { onWindowCapture } from "../../../../../lib/listen";
import { emitted, routedMemo, routedOnCleanup, routedOnSettled } from "../../../../../lib/routed";
import { AudioInput } from "../../../../../module/systems/audio-input/audio-input";
import { ModalConfirm } from "../../../../../ui/modal-confirm/modal-confirm";
import { OverlayHandle } from "../../../../../ui/overlay/overlay-handle";
import vars from "./ai-creator.module.css";
import {
  addRow,
  answerProposal,
  bankNotice,
  bankReady,
  bankRows,
  cancelEdit,
  deleteRow,
  dropWordPuzzles,
  editRow,
  finishEdit,
  hasChanges,
  isUnsaved,
  kicker,
  leaveQuestionBank,
  loadBank,
  regenerate,
  saveBank,
  shorten,
  sourceLine,
  toggleVoiceover,
  typeInRow,
  type BankRow,
  type QuestionBankState,
} from "./question-bank";
import { QuestionBankRow, VoiceoverRow } from "./question-bank-row";
import styles from "./question-bank.module.css";
import { RichText } from "./rich-text";

/** Rows shown before "Show all", and the most a bank can have. */
const FIRST_ROWS = 20;
const MAX_ROWS = 50;

const STR_ADD = "+ Add a question";
const STR_REGENERATE_ALL = "↻ Regenerate all";
const STR_SHORTEN = "Shorten the answers";
const STR_ACCEPT_ALL = "Accept all";
const STR_REJECT_ALL = "Reject all";
const STR_COLUMNS = ["#", "QUESTION", "ANSWER", "CAN GO IN", ""] as const;
const STR_SHOWING = "Showing ";
const STR_OF = " of ";
const STR_SEPARATOR = " · ";
const STR_SHOW_ALL = "Show all";
const STR_ANSWER_FIRST = "Accept or reject the proposed changes first";
const STR_SAVE = "Save changes";
const STR_READY = "Ready →";
const STR_READY_TITLE = "Open the side panel to preview your JIG";
const STR_REVIEW_HEADING = "Check your questions";
const STR_BACK = "Back to the brief";
const STR_CREATE = "Create modules";
const STR_CREATE_TITLE = "Make the modules from these questions";
const STR_LOAD_FAILED = "The questions couldn't be loaded. Check your connection and try again.";
const STR_TRY_AGAIN = "Try again";
const STR_CONFIRM_TITLE = "Go back to the brief?";
const STR_CONFIRM_TEXT = "These questions will be deleted. I'll write new ones from your brief.";
const STR_CONFIRM_KEEP = "Keep these questions";
const STR_CONFIRM_BACK = "Go back";

function proposedChanges(count: number): string {
  return `${count} proposed change${count === 1 ? "" : "s"}: `;
}

export interface QuestionBankPageProps {
  /** Read once. */
  readonly state: QuestionBankState;
}

export function QuestionBankPage(props: QuestionBankPageProps): JSX.Element {
  const { state } = props;
  const { review } = state;
  const isReview = review !== undefined;
  routedOnSettled(() => void loadBank(state));
  routedOnCleanup(() => leaveQuestionBank(state));
  // The browser asks before a refresh or a closed tab loses anything.
  onWindowCapture(
    "beforeunload",
    (event) => {
      if (isUnsaved(state)) event.preventDefault();
    },
    { passive: false },
  );

  const isLoaded = () => state.data.signal() !== null;
  const rows = routedMemo(() => bankRows(isReview, state.rows.signal(), state.data.signal()));
  const notice = routedMemo(() => bankNotice(isReview, state.rows.signal(), state.data.signal()));
  const dirty = routedMemo(() => hasChanges(state.rows.signal(), state.data.signal(), state.forms.signal()));
  const all = (): readonly BankRow[] => emitted(rows) ?? [];
  const shown = () => (state.showAll.signal() ? all() : all().slice(0, FIRST_ROWS));
  const proposals = () => all().filter((row) => row.proposal !== null).length;
  const busy = () => state.busy.signal();
  const isBlocked = () => busy() || proposals() > 0;
  const blockedTitle = () => (proposals() > 0 ? STR_ANSWER_FIRST : "");
  // One recorder, which the page owns: it moves with its row, and a recording or an upload goes on. Not children(),
  // which makes it again when no row reads it for a moment.
  const recorder = (
    <Show when={state.voiceover.signal()} keyed>
      {({ input }) => <AudioInput state={input} host={{ "data-slot": "voiceover" }} />}
    </Show>
  );
  const hasRecorder = (row: BankRow): boolean => state.voiceover.signal()?.id === row.id;

  return (
    <span class={[vars["vars"], styles["host"]]} data-component="QuestionBankPage" data-slot="main">
      <div class={styles["card"]}>
        <header>
          <div>
            <div class={styles["kicker"]}>{kicker(isReview, state.rows.signal(), isLoaded())}</div>
            <h1 dir="auto">{isReview ? STR_REVIEW_HEADING : state.editor.jig.displayName.signal()}</h1>
            <div class={styles["sub"]}>
              <RichText text={sourceLine(state.data.signal())} />
            </div>
          </div>
          <div class={styles["actions"]}>
            <button form="" class={styles["pill"]} disabled={busy() || !isLoaded() || all().length >= MAX_ROWS} onClick={() => addRow(state)}>
              {STR_ADD}
            </button>
            <button form="" class={styles["pill"]} disabled={busy() || !isLoaded()} onClick={() => void regenerate(state, null)}>
              {STR_REGENERATE_ALL}
            </button>
          </div>
        </header>
        <Show when={state.isLoadFailed.signal()}>
          <div class={styles["notice"]} role="alert">
            <span>{STR_LOAD_FAILED}</span>
            <button form="" class={styles["pill"]} onClick={() => void loadBank(state)}>
              {STR_TRY_AGAIN}
            </button>
          </div>
        </Show>
        <Show when={(emitted(notice)?.text ?? "") !== ""}>
          <div class={styles["notice"]}>
            <span>
              <RichText text={emitted(notice)?.text ?? ""} />
            </span>
            <span class={styles["buttons"]}>
              <Show when={emitted(notice)?.shorten === true}>
                <button form="" class={[styles["pill"], styles["red"]]} disabled={busy()} onClick={() => void shorten(state)}>
                  {STR_SHORTEN}
                </button>
              </Show>
              <Show when={(emitted(notice)?.drop ?? "") !== ""}>
                <button form="" class={styles["pill"]} disabled={busy()} onClick={() => void dropWordPuzzles(state)}>
                  {emitted(notice)?.drop}
                </button>
              </Show>
            </span>
          </div>
        </Show>
        <Show when={state.message.signal() !== ""}>
          <div class={styles["message"]}>{state.message.signal()}</div>
        </Show>
        <Show when={proposals() > 0}>
          <div class={styles["proposals"]}>
            {proposedChanges(proposals())}
            <button form="" class={styles["small"]} onClick={() => answerProposal(state, "accept")}>
              {STR_ACCEPT_ALL}
            </button>
            <button form="" class={[styles["small"], styles["light"]]} onClick={() => answerProposal(state, "reject")}>
              {STR_REJECT_ALL}
            </button>
          </div>
        </Show>
        <table>
          <thead>
            <tr>
              <For each={STR_COLUMNS}>{(column) => <th>{column}</th>}</For>
            </tr>
          </thead>
          <tbody>
            {/* By place, not by row: a change of the rows leaves the open form as it is. */}
            <For each={shown()} keyed={false}>
              {(row, index) => (
                <>
                  <QuestionBankRow
                    row={row()}
                    number={index + 1}
                    form={state.forms.signal().get(row().id)}
                    busy={busy()}
                    voiceoverOpen={hasRecorder(row())}
                    onVoiceover={() => toggleVoiceover(state, row().id)}
                    onEdit={() => editRow(state, row())}
                    onType={(typed) => typeInRow(state, row().id, typed)}
                    onCancelEdit={() => cancelEdit(state, row().id)}
                    onDone={() => finishEdit(state, row().id)}
                    onDelete={() => deleteRow(state, row().id)}
                    onRegenerate={() => void regenerate(state, row().id)}
                    onAnswer={(answer) => answerProposal(state, answer, row().id)}
                  />
                  <Show when={hasRecorder(row())}>
                    <VoiceoverRow recorder={recorder} />
                  </Show>
                </>
              )}
            </For>
          </tbody>
        </table>
        <footer>
          <span>
            {STR_SHOWING}
            {shown().length}
            {STR_OF}
            {all().length}
            <Show when={!state.showAll.signal() && all().length > shown().length}>
              {STR_SEPARATOR}
              <button form="" class={styles["link"]} onClick={() => state.showAll.set(true)}>
                {STR_SHOW_ALL}
              </button>
            </Show>
          </span>
          <span class={styles["actions"]}>
            <Show when={isReview}>
              <button form="" class={styles["pill"]} disabled={busy()} onClick={() => state.confirmBack.set(true)}>
                {STR_BACK}
              </button>
            </Show>
            <button
              form=""
              class={styles["pill"]}
              disabled={isBlocked() || emitted(dirty) !== true}
              title={blockedTitle()}
              onClick={() => void saveBank(state)}
            >
              {STR_SAVE}
            </button>
            <button
              form=""
              class={[styles["pill"], styles["red"]]}
              disabled={isBlocked() || all().length === 0}
              title={blockedTitle() || (isReview ? STR_CREATE_TITLE : STR_READY_TITLE)}
              onClick={() => void bankReady(state)}
            >
              {isReview ? STR_CREATE : STR_READY}
            </button>
          </span>
        </footer>
      </div>
      <Show when={state.confirmBack.signal()}>
        <OverlayHandle>
          <ModalConfirm
            title={STR_CONFIRM_TITLE}
            content={STR_CONFIRM_TEXT}
            cancelText={STR_CONFIRM_KEEP}
            confirmText={STR_CONFIRM_BACK}
            onCancel={() => state.confirmBack.set(false)}
            onConfirm={() => {
              state.confirmBack.set(false);
              review?.onBack();
            }}
          />
        </OverlayHandle>
      </Show>
    </span>
  );
}

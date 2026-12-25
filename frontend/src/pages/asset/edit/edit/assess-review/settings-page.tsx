// The settings page of an Assess & Review JIG (frontend/apps/crates/entry/asset/edit/src/edit/assess_review.rs:934-968
// and elements/src/entry/asset/edit/assess-review/settings.ts). Consumer: ../edit-main.tsx.
// Cases: assess-review.test.ts.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { mediaUi } from "../../../../../lib/path";
import { emitted, routedEffect, routedMemo, routedOnSettled } from "../../../../../lib/routed";
import { goToRouteJig } from "../actions";
import { openSidebar, type AssetEditState } from "../state";
import vars from "./ai-creator.module.css";
import { ExamplePlay } from "./example-play";
import styles from "./review-settings.module.css";
import { createSettings, examplePlays, loadSettings, openFirstActivity, openPicker, perPlaySummary, toggleReshuffle } from "./settings";
import { themeOption } from "../../../../../lib/assess-review-themes";
import { ThemePicker } from "./theme-picker";

/** The question that the example plays mark; the last one of a shorter bank. */
const HIGHLIGHT = 7;

const STR_HEADING = "Assess & Review settings";
const STR_DONE = "Done";
const STR_DONE_TITLE = "Open the side panel";
const STR_RESHUFFLE = "Reshuffle every play";
const STR_RESHUFFLE_DESC = "Each question moves to a different activity each time a student plays";
const STR_BANK_DESC = "Kept on the JIG. Questions are edited here only, not inside an activity";
const STR_EDIT_BANK = "Edit bank";
const STR_PER_ACTIVITY = "Questions per activity";
const STR_PER_ACTIVITY_DESC = "Change it in each activity's Settings step";
const STR_OPEN_ACTIVITY = " · open an activity";
const STR_SCORES = "Scores";
const STR_SCORES_DESC = "Saved to Jigzi tracking, per student and per question, like any JIG";
const STR_ON = "✓ On";
const STR_LOOK = "Look: ";
const STR_PICKED_BY_AI = "Jigzi theme picked by AI for ";
const STR_THEME_FOR = "Jigzi theme for ";
const STR_LOAD_FAILED = "The settings couldn't be loaded. Check your connection and try again.";
const STR_TRY_AGAIN = "Try again";
const STR_CHANGE_LOOK = "Change look";

function builtLine(questions: number, activities: number): string {
  return `JIG BUILT · ${questions} QUESTIONS · ${activities} ACTIVITIES`;
}
function bankTitle(questions: number): string {
  return `Question bank · ${questions} questions`;
}
function exampleTitle(question: number, isReshuffled: boolean): string {
  return `Example: where questions land in ${isReshuffled ? "two plays" : "every play"} (Q${question} highlighted)`;
}

export interface SettingsPageProps {
  /** Read once. */
  readonly editor: AssetEditState;
}

export function SettingsPage(props: SettingsPageProps): JSX.Element {
  const { editor } = props;
  const state = createSettings(editor);
  routedOnSettled(() => void loadSettings(state));
  // "Change look" of the preview, also when this page is open behind it.
  routedEffect(
    () => editor.openThemePicker.signal(),
    (isAsked) => {
      if (!isAsked) return;
      editor.openThemePicker.set(false);
      openPicker(state);
    },
  );
  const data = () => state.data.signal();
  const questionCount = () => data()?.bank.questions.length ?? 0;
  const activityCount = () => data()?.activities.length ?? 0;
  const highlight = () => Math.min(HIGHLIGHT, questionCount());
  const theme = () => themeOption(editor.jig.theme.signal());
  const plays = routedMemo(() => examplePlays(data(), editor.jigId, state.reshuffle.signal()));
  // A new object with every opening: "Change look" while the picker is open makes it again, with its first tab and search.
  const opening = routedMemo(() => (state.picker.signal() ? {} : undefined));
  return (
    <span data-slot="main" style={{ display: "contents" }}>
      <span class={[vars["vars"], styles["host"]]} data-component="ReviewSettings">
        <div class={styles["wrap"]}>
          <div class={styles["top"]}>
            <div>
              <Show when={data() !== null}>
                <div class={styles["kicker"]}>{builtLine(questionCount(), activityCount())}</div>
              </Show>
              <h1>{STR_HEADING}</h1>
            </div>
            <button form="" class={[styles["pill"], styles["red"]]} title={STR_DONE_TITLE} onClick={() => openSidebar(editor)}>
              {STR_DONE}
            </button>
          </div>
          <Show when={state.isLoadFailed.signal()}>
            <div class={styles["card"]}>
              <div class={styles["row"]} role="alert">
                <div class={styles["title"]}>{STR_LOAD_FAILED}</div>
                <button form="" class={styles["pill"]} onClick={() => void loadSettings(state)}>
                  {STR_TRY_AGAIN}
                </button>
              </div>
            </div>
          </Show>
          <Show when={data() !== null}>
            <div class={styles["card"]}>
              <div class={styles["row"]}>
                <div>
                  <div class={styles["title"]}>{STR_RESHUFFLE}</div>
                  <div class={styles["desc"]}>{STR_RESHUFFLE_DESC}</div>
                </div>
                <button
                  form=""
                  class={[styles["switch"], state.reshuffle.signal() ? styles["on"] : undefined]}
                  role="switch"
                  aria-checked={state.reshuffle.signal() ? "true" : "false"}
                  aria-label={STR_RESHUFFLE}
                  disabled={state.isReshuffleBusy.signal()}
                  onClick={() => void toggleReshuffle(state)}
                />
              </div>
              <div class={styles["row"]}>
                <div>
                  <div class={styles["title"]}>{bankTitle(questionCount())}</div>
                  <div class={styles["desc"]}>{STR_BANK_DESC}</div>
                </div>
                <button form="" class={styles["pill"]} onClick={() => goToRouteJig(editor, "QuestionBank")}>
                  {STR_EDIT_BANK}
                </button>
              </div>
              <div class={styles["row"]}>
                <div>
                  <div class={styles["title"]}>{STR_PER_ACTIVITY}</div>
                  <div class={styles["desc"]}>{STR_PER_ACTIVITY_DESC}</div>
                </div>
                <button form="" class={styles["pill"]} onClick={() => openFirstActivity(state)}>
                  {perPlaySummary(data())}
                  {STR_OPEN_ACTIVITY}
                </button>
              </div>
              <div class={styles["row"]}>
                <div>
                  <div class={styles["title"]}>{STR_SCORES}</div>
                  <div class={styles["desc"]}>{STR_SCORES_DESC}</div>
                </div>
                <span class={styles["onText"]}>{STR_ON}</span>
              </div>
            </div>
          </Show>
          <div class={styles["card"]}>
            <div class={styles["look"]}>
              <img data-shadow src={mediaUi(`theme/${theme().id}/bg.jpg`)} alt="" />
              <div>
                <div class={styles["title"]}>
                  {STR_LOOK}
                  {theme().label}
                </div>
                <div class={styles["desc"]}>
                  {data()?.bank.brief.theme === theme().themeId ? STR_PICKED_BY_AI : STR_THEME_FOR}
                  <span dir="auto">{data()?.settings.topic}</span>
                </div>
              </div>
              <button form="" class={[styles["pill"], styles["navy"]]} onClick={() => openPicker(state)}>
                {STR_CHANGE_LOOK}
              </button>
            </div>
          </div>
          <Show when={(emitted(plays)?.length ?? 0) > 0}>
            <div class={styles["card"]}>
              <div class={styles["row"]} style={{ "border-bottom": "none", "padding-bottom": "0" }}>
                <div class={styles["title"]}>{exampleTitle(highlight(), state.reshuffle.signal())}</div>
              </div>
              <div class={styles["plays"]}>
                <For each={emitted(plays)}>{(play, index) => <ExamplePlay play={play} number={index() + 1} highlight={highlight()} />}</For>
              </div>
            </div>
          </Show>
        </div>
      </span>
      <Show when={emitted(opening)} keyed>
        {(_opening) => <ThemePicker state={state} />}
      </Show>
    </span>
  );
}

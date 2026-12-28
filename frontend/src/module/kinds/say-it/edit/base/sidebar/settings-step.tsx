// The third step's sidebar: the settings, the instructions, and what students read and hear after each try.
//
// Consumers: ./sidebar.tsx. Cases: ../../editor.test.tsx.
import type { JSX } from "@solidjs/web";
import { Match, Show, Switch, untrack } from "solid-js";
import type { ModuleAssist } from "../../../../../../contract/index";
import { SAY_IT_MAX_SCORE, SAY_IT_MAX_TRIES } from "../../../../../../lib/module-body/say-it";
import { createMutable } from "../../../../../../lib/mutable";
import type { SidebarState } from "../../../../../groups/design/edit/kind/base/sidebar/state";
import { StepTabs } from "../../../../../groups/design/edit/kind/base/sidebar/step-tabs";
import { createSettingsButton, createSettingsValue, customKind } from "../../../../../shell/edit/settings/button/state";
import { drawn, eitherLine } from "../../../../../shell/edit/settings/either-line";
import { Settings } from "../../../../../shell/edit/settings/settings";
import { moduleSettingsLineWithLabel, type ModuleSettingsLine } from "../../../../../shell/edit/settings/state";
import { TextAudioEditor } from "../../../../../systems/text-audio/editor/editor";
import { createTextAudioEditor } from "../../../../../systems/text-audio/editor/state";
import { instructionsFor, notYetFor, STR_PASSED } from "../../../common/texts";
import { modifyContent, setPronunciation, updateSettings, type AssistKey, type Base } from "../state";
import { AshkenaziIcon, IsraeliIcon, NoPassMarkIcon, OneTryIcon, PassMarkIcon } from "./setting-icons";
import styles from "./steps.module.css";

const STR_PRONUNCIATION = "Which Hebrew pronunciation do you teach?";
const STR_ISRAELI = "Israeli (Shabbat)";
const STR_ASHKENAZI = "Ashkenazi (Shabbos)";
const STR_TRIES = "How many tries does the student get?";
const STR_ONE_TRY = "one try";
const STR_MANY_TRIES = "multiple tries";
const STR_NEEDED = "What score does the student need?";
const STR_PASS_MARK = "pass mark";
const STR_NO_PASS_MARK = "no pass mark";
const STR_COUNTS = "Would you like to include score?";
const STR_COUNTED = "include in final score";
const STR_NOT_COUNTED = "don't include in final score";
const STR_AFTER_TRY = "After each try";

const DEFAULT_TRIES = 3;
const DEFAULT_PASS_MARK = 70;
const MAX_ASSIST = 140;

type TabKind = "play-settings" | "instructions" | "feedback";
const KINDS: readonly TabKind[] = ["play-settings", "instructions", "feedback"];

export function SettingsStep(props: { readonly sidebar: SidebarState<Base> }): JSX.Element {
  const { base, tabKind } = untrack(() => props.sidebar);
  const tab = createMutable<{ readonly kind: TabKind }>({ kind: "play-settings" });
  base.continueNextFn.set(() => {
    const next = KINDS[KINDS.indexOf(tab.get().kind) + 1];
    if (next === undefined) return false;
    tab.set({ kind: next });
    return true;
  });
  return (
    <StepTabs tab={tab} tabKind={tabKind} kinds={KINDS} sizeable inheritOverflow onOpenTab={(kind) => tab.set({ kind })}>
      {({ kind }) => (
        <Switch>
          <Match when={kind === "play-settings"}>
            <PlaySettings base={base} />
          </Match>
          <Match when={kind === "instructions"}>
            <Assist base={base} which="instructions" />
          </Match>
          <Match when={kind === "feedback"}>
            <Feedback base={base} />
          </Match>
        </Switch>
      )}
    </StepTabs>
  );
}

/** Read once. */
interface BaseProps {
  readonly base: Base;
}

function PlaySettings(props: BaseProps): JSX.Element {
  const base = untrack(() => props.base);
  const { playSettings: settings, pronunciation } = base;
  const lines = [
    eitherLine({
      label: STR_PRONUNCIATION,
      off: drawn("israeli", STR_ISRAELI, IsraeliIcon),
      on: drawn("ashkenazi", STR_ASHKENAZI, AshkenaziIcon),
      isOn: () => pronunciation.signal() === "Ashkenazi",
      onChange: (isAshkenazi) => setPronunciation(base, isAshkenazi ? "Ashkenazi" : "Israeli"),
    }),
    triesLine(base),
    passMarkLine(base),
    eitherLine({
      label: STR_COUNTS,
      off: customKind("score-off", STR_NOT_COUNTED),
      on: customKind("score", STR_COUNTED),
      isOn: () => settings.signal().counts_in_score,
      onChange: (counts_in_score) => updateSettings(base, { counts_in_score }),
    }),
  ];
  return <Settings state={{ lines }} />;
}

function triesLine(base: Base): ModuleSettingsLine {
  const { playSettings: settings } = base;
  const first = settings.get().tries;
  const many = createMutable(first > 1 ? first : DEFAULT_TRIES);
  const value = createSettingsValue({
    value: many,
    onChange: (tries) => updateSettings(base, { tries }),
    labelTemplate: { prefix: "Student gets", postfixSingular: "try", postfixPlural: "tries" },
    inputKind: { Select: SAY_IT_MAX_TRIES },
    max: SAY_IT_MAX_TRIES,
  });
  return moduleSettingsLineWithLabel(STR_TRIES, [
    createSettingsButton({ kind: drawn("one-try", STR_ONE_TRY, OneTryIcon), active: () => settings.signal().tries === 1, onClick: () => updateSettings(base, { tries: 1 }) }),
    createSettingsButton({
      kind: customKind("attempts", STR_MANY_TRIES),
      active: () => settings.signal().tries > 1,
      value,
      onClick: () => {
        if (many.get() === 1) many.set(DEFAULT_TRIES);
        updateSettings(base, { tries: many.get() });
      },
    }),
  ]);
}

function passMarkLine(base: Base): ModuleSettingsLine {
  const { playSettings: settings } = base;
  const mark = createMutable(settings.get().pass_mark ?? DEFAULT_PASS_MARK);
  const value = createSettingsValue({
    value: mark,
    onChange: (pass_mark) => updateSettings(base, { pass_mark }),
    labelTemplate: { prefix: "Student needs", postfixSingular: "out of 100", postfixPlural: "out of 100" },
    inputKind: "Field",
    max: SAY_IT_MAX_SCORE,
  });
  return moduleSettingsLineWithLabel(STR_NEEDED, [
    createSettingsButton({ kind: drawn("pass-mark", STR_PASS_MARK, PassMarkIcon), active: () => settings.signal().pass_mark !== null, value, onClick: () => updateSettings(base, { pass_mark: mark.get() }) }),
    createSettingsButton({ kind: drawn("no-pass-mark", STR_NO_PASS_MARK, NoPassMarkIcon), active: () => settings.signal().pass_mark === null, onClick: () => updateSettings(base, { pass_mark: null }) }),
  ]);
}

function Assist(props: BaseProps & { readonly which: AssistKey }): JSX.Element {
  const { base, which } = untrack(() => ({ base: props.base, which: props.which }));
  const assist = base.assists[which];
  const save = (value: ModuleAssist, alsoHistory: boolean): void => modifyContent(base, (content) => void (content[which] = value), !alsoHistory);
  const label = which === "instructions" ? "Instructions for the student" : "Written feedback";
  // What students read while the teacher has written nothing.
  const hasRecording = base.items.get().some(({ audio }) => audio !== null);
  const placeholder = which === "instructions" ? instructionsFor(base.unit.get(), hasRecording) : which === "passed" ? STR_PASSED : notYetFor(hasRecording);
  return <TextAudioEditor state={createTextAudioEditor(assist, { save }, { label, placeholder, max: MAX_ASSIST })} />;
}

function Feedback(props: BaseProps): JSX.Element {
  const base = untrack(() => props.base);
  const mark = (): number | null => base.playSettings.signal().pass_mark;
  return (
    <div class={styles["feedback"]}>
      <section>
        <h3 class={styles["feedbackTitle"]}>{mark() === null ? STR_AFTER_TRY : `Passed (${mark()} or more)`}</h3>
        <Assist base={base} which="passed" />
      </section>
      <Show when={mark() !== null}>
        <section>
          <h3 class={styles["feedbackTitle"]} data-passed="false">{`Not yet (below ${mark()})`}</h3>
          <Assist base={base} which="not_yet" />
        </section>
      </Show>
    </div>
  );
}

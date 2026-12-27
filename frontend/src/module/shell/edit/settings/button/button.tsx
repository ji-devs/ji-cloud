// A button of the settings step: icon, number, label, the bubble that edits the number, and a tooltip.
//
// Owns: render_button (components/src/module/_common/edit/settings/button/dom.rs) and its element
// (elements/src/module/_common/edit/widgets/settings/button.ts).
// Consumers: settings.tsx, and the groups and kinds that place a button themselves.
// The text field commits when it leaves the page; a select commits on change.
// Cases: button.test.tsx.
import { Dynamic, type JSX } from "@solidjs/web";
import { For, Match, Show, Switch, untrack } from "solid-js";
import { onCapture, onWindow } from "../../../../../lib/listen";
import { routedOnCleanup, routedOnSettled } from "../../../../../lib/routed";
import { hostAttrs, type HostProps } from "../../../../../ui/host";
import { ImgUi } from "../../../../../ui/img-ui/img-ui";
import { OverlayHandle } from "../../../../../ui/overlay/overlay-handle";
import { OverlayTooltipInfo } from "../../../../../ui/overlay-tooltip-info/overlay-tooltip-info";
import styles from "./button.module.css";
import { ModuleSettingsBubble } from "./module-settings-bubble";
import { ModuleSettingsBubbleContent } from "./module-settings-bubble-content";
import { getInputKind, settingsButtonId, type InputKind, type SettingsButton, type SettingsButtonId, type SettingsValue } from "./state";

/** The kinds with a single icon for every state (button.ts:35-38). */
const ONE_IMAGE: ReadonlySet<string> = new Set(["n_choices", "rounds"]);

const STR_LABEL: Record<SettingsButtonId, string> = {
  randomize: "randomize",
  order: "ask in order",
  "no-limit": "no limit",
  attempts: "multiple tries",
  score: "include in final score",
  "score-off": "don't include in final score",
  "time-limit-off": "no time limit",
  "time-limit": "time limit",
  "continue-automatically": "after video",
  "continue-click": "clicking next",
  "continue-all": "clicking all items",
  "continue-some": "clicking a minimum",
  highlight: "highlight at start",
  "highlight-off": "don't highlight",
  "card-single": "double-sided",
  "card-double": "side-by-side",
  "cards-show-all": "show all",
  "cards-show-some": "show some",
  rounds: "pages per game",
  n_choices: "cards per page",
  n_pairs: "pairs per game",
  "n_pairs-alt": "pairs per page",
  swap: "card position",
  "video-captions": "play with captions",
  "play-click": "play on click",
  mute: "play without sound",
  loop: "play on loop",
};

const ICONS = "module/_common/edit/widgets/sidebar/settings/icons";

export interface ButtonProps {
  readonly state: SettingsButton;
  readonly host?: HostProps | undefined;
}

export function Button(props: ButtonProps): JSX.Element {
  const state = untrack(() => props.state);
  const id = settingsButtonId(state.kind);
  const label = typeof state.kind === "string" ? STR_LABEL[state.kind] : state.kind.label;
  const Icon = typeof state.kind === "string" ? undefined : state.kind.Icon;
  const isOneImage = ONE_IMAGE.has(id);
  let root!: HTMLSpanElement;

  // A press outside closes the bubble when it ends: the sidebar gets shorter then, and an earlier end would move what was
  // pressed away from under the pointer. The click that follows comes after the bubble's value is reported.
  let isPressOutside = false;
  onWindow("mousedown", (event) => {
    // A press on the bare root, outside its content, is outside.
    isPressOutside = event.target === root || !event.composedPath().includes(root);
  });
  onWindow("mouseup", () => {
    if (isPressOutside && state.bubbleOpen.get()) state.bubbleOpen.setNeq(false);
  });

  const onClick = (event: MouseEvent): void => {
    // A click inside the bubble does not change the setting.
    if (event.target instanceof Element && event.target.closest('[data-component="ModuleSettingsBubble"]') !== null) return;
    state.onClick?.();
    if (state.value !== undefined) state.bubbleOpen.setNeq(!state.bubbleOpen.get());
  };

  const rootAttrs = hostAttrs("ModuleSettingsButton", styles["host"], () => props.host);
  return (
    <span
      {...rootAttrs}
      ref={[(element) => { root = element; }, onCapture("click", onClick)]}
      data-testid="moduleEditor.settingsButton"
      data-label={label}
      data-active={state.active() ? "" : undefined}
    >
      <div class={styles["iconAndLabel"]}>
        <div class={styles["icon"]}>
          <Show when={Icon === undefined} fallback={<svg class={styles["drawn"]} viewBox="0 0 64 64" aria-hidden="true"><Dynamic component={Icon} /></svg>}>
            <ImgUi path={`${ICONS}/${id}.svg`} host={{ class: [styles["image"], isOneImage ? undefined : state.active() ? styles["hidden"] : styles["offHover"]] }} />
            <Show when={!isOneImage}>
              <ImgUi path={`${ICONS}/${id}-hover.svg`} host={{ class: [styles["image"], state.active() ? styles["hidden"] : styles["onHover"]] }} />
              <ImgUi path={`${ICONS}/${id}-active.svg`} host={{ class: [styles["image"], state.active() ? undefined : styles["hidden"]] }} />
            </Show>
          </Show>
          <Show when={state.value}>
            {(value) => <span class={[styles["circle"], state.active() ? styles["active"] : undefined]}>{Number(value().text())}</span>}
          </Show>
        </div>
        <div class={styles["label"]}>{label}</div>
      </div>
      <Show when={state.value}>
        {(value) => (
          <Show when={state.bubbleOpen.signal()}>
            {/* An inactive button's bubble exists without being shown, as its slot did not. */}
            <div class={state.active() ? styles["bubble"] : styles["hidden"]}>
              <ModuleSettingsBubble onClose={() => state.bubbleOpen.setNeq(false)} host={{ "data-slot": "bubble" }}>
                <ModuleSettingsBubbleContent kind={id} value={value().text()} valueLabelTemplate={value().labelTemplate}>
                  <ValueInput value={value()} inputKind={value().inputKind ?? getInputKind(state.kind)} />
                </ModuleSettingsBubbleContent>
              </ModuleSettingsBubble>
            </div>
          </Show>
        )}
      </Show>
      <Show when={state.tooltip.signal()} keyed>
        {(tooltip) => <ButtonTooltip body={tooltip} onClose={() => state.tooltip.setNeq(undefined)} />}
      </Show>
    </span>
  );
}

function ButtonTooltip(props: { readonly body: string; readonly onClose: () => void }): JSX.Element {
  let target: HTMLSpanElement | undefined;
  return (
    <span ref={target}>
      <OverlayHandle>
        <OverlayTooltipInfo
          marginX={-32}
          target={() => target}
          targetAnchor="br"
          contentAnchor="oppositeV"
          body={props.body}
          closeable
          strategy="track"
          onClose={props.onClose}
        />
      </OverlayHandle>
    </span>
  );
}

function ValueInput(props: { readonly value: SettingsValue; readonly inputKind: InputKind | undefined }): JSX.Element {
  const selectMax = (): number | undefined => (typeof props.inputKind === "object" ? props.inputKind.Select : undefined);
  return (
    <Switch>
      <Match when={props.inputKind === "Field"}>
        <FieldInput value={props.value} />
      </Match>
      <Match when={selectMax()}>{(max) => <SelectInput value={props.value} max={max()} />}</Match>
    </Switch>
  );
}

/** render_input_field. */
function FieldInput(props: { readonly value: SettingsValue }): JSX.Element {
  const value = untrack(() => props.value);
  let input!: HTMLInputElement;
  // Focused in a later task, so that blur works (button/dom.rs:153-159).
  routedOnSettled(() => {
    setTimeout(() => input.focus(), 0);
  });
  routedOnCleanup(() => value.handleEvent(input.value));
  return <input ref={input} value={value.text()} data-testid="moduleEditor.settingsInput" />;
}

/** render_input_select: 1 to `max`. */
function SelectInput(props: { readonly value: SettingsValue; readonly max: number }): JSX.Element {
  return (
    <select
      value={props.value.text()}
      ref={(element) => onCapture("change", () => props.value.handleEvent(element.value))(element)}
      data-testid="moduleEditor.settingsInput"
    >
      <For each={Array.from({ length: props.max }, (_, at) => String(at + 1))}>{(text) => <option value={text}>{text}</option>}</For>
    </select>
  );
}

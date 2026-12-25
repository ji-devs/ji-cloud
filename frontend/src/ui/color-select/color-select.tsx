// The colour picker: the theme's colours, the general ones, the user's own, and a button that adds one.
//
// Owns: components/src/color_select/dom.rs and
// elements/src/module/_common/edit/widgets/color-select/color-select.ts.
// Consumers: groups/cards/edit/sidebar/step-2/custom-background.
// Cases: color-select.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { hexToRgba8, rgba8ToHex } from "../../lib/colors";
import { onCapture } from "../../lib/listen";
import { routedOnCleanup } from "../../lib/routed";
import { themeColors, type Rgba8 } from "../../lib/themes";
import { ButtonIcon } from "../button-icon/button-icon";
import { ButtonRect } from "../button-rect/button-rect";
import { hostAttrs, type HostProps } from "../host";
import { InputColor } from "../input-color/input-color";
import { ColorSelectItem } from "./color-select-item";
import { ColorSelectSection } from "./color-select-section";
import styles from "./color-select.module.css";
import { addUserColor, deleteUserColor, isSameColor, loadUserColors, setSelected, type ColorSelector } from "./state";

const STR_SYSTEM_COLORS_LABEL = "General colors";
const STR_THEME_COLORS_LABEL = "Theme colors";
const STR_USER_COLORS_LABEL = "My colors";
const STR_ADD_COLOR = "Add color";
const STR_REMOVE_COLOR = "Remove color";

/** The delete button is inside the colour, which hears its click first. */
const isDeleteButton = (target: EventTarget | null): boolean => target instanceof Element && target.closest('[data-testid="colorSelect.delete"]') !== null;

export interface ColorSelectProps {
  /** Read once. */
  state: ColorSelector;
  /** Whether a button takes the chosen colour away again: the value null. */
  removable?: boolean | undefined;
  host?: HostProps | undefined;
}

export function ColorSelect(props: ColorSelectProps): JSX.Element {
  const root = hostAttrs("ColorSelect", styles["host"], () => props.host);
  const state = props.state;
  // The request belongs to the element (a `.future` of dom.rs:28), not to the state: it ends when the picker closes.
  routedOnCleanup(loadUserColors(state));

  const item = (color: Rgba8, deleteButton?: JSX.Element): JSX.Element => (
    <ColorSelectItem
      color={rgba8ToHex(color)}
      selected={isSameColor(color, state.value.signal())}
      deletable={deleteButton !== undefined}
      deleteButton={deleteButton}
      host={{ ref: onCapture("click", (event) => {
          if (!isDeleteButton(event.target)) setSelected(state, color);
        }),
      }}
    />
  );

  return (
    <span {...root}>
      <h2 class={styles["label"]}>{state.label ?? ""}</h2>
      <div class={styles["sections"]}>
        <ColorSelectSection label={STR_THEME_COLORS_LABEL}>
          <For each={themeColors(state.themeId())}>{(color) => item(color)}</For>
        </ColorSelectSection>
        <ColorSelectSection label={STR_SYSTEM_COLORS_LABEL}>
          <For each={state.systemColors}>{(color) => item(color)}</For>
        </ColorSelectSection>
        <Show when={state.userColors.signal().length > 0}>
          <ColorSelectSection label={STR_USER_COLORS_LABEL}>
            <For each={state.userColors.signal()}>
              {(color, at) =>
                item(
                  color,
                  <ButtonIcon icon="circle-x-blue" host={{ "data-testid": "colorSelect.delete", ref: onCapture("click", () => void deleteUserColor(state, at())) }} />,
                )
              }
            </For>
          </ColorSelectSection>
        </Show>
      </div>
      <hr class={styles["line"]} />
      <InputColor onChange={({ value }) => void addUserColor(state, hexToRgba8(value))} host={{ "data-testid": "colorSelect.add" }}>
        <ButtonRect kind="filled" color="blue">
          {STR_ADD_COLOR}
        </ButtonRect>
      </InputColor>
      <Show when={props.removable === true && state.value.signal() !== null}>
        <ButtonRect kind="text" color="blue" host={{ "data-testid": "colorSelect.remove", ref: onCapture("click", () => setSelected(state, null)) }}>
          {STR_REMOVE_COLOR}
        </ButtonRect>
      </Show>
    </span>
  );
}

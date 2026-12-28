// Quick replies, one of which can open a field for a number from 5 to 50
// (elements/src/entry/asset/ai-creator/widgets.ts:217-335). Consumers: widget.tsx, suggestions.tsx.
// Cases: chat-view.test.tsx.
import type { JSX } from "@solidjs/web";
import { createSignal, For, Show } from "solid-js";
import { hostAttrs } from "../../../../ui/host";
import { MAX_QUESTION_COUNT, MIN_QUESTION_COUNT } from "./brief";
import styles from "./chips.module.css";
import { readCount } from "./number-field";

const STR_OK = "OK";

export interface Chip {
  readonly label: string;
  readonly recommended?: boolean;
  readonly selected?: boolean;
  /** Opens the number field in its place. */
  readonly number?: boolean;
}

export interface ChipsProps {
  readonly chips: readonly Chip[];
  readonly onPick: (index: number, label: string) => void;
  readonly onPickNumber?: (value: number) => void;
}

export function Chips(props: ChipsProps): JSX.Element {
  const [isNumberOpen, setNumberOpen] = createSignal(false);
  let input: HTMLInputElement | undefined;
  const submit = (event: SubmitEvent): void => {
    event.preventDefault();
    const value = input === undefined ? undefined : readCount(input);
    if (value === undefined) return;
    setNumberOpen(false);
    props.onPickNumber?.(value);
  };
  const root = hostAttrs("AiCreatorChips", styles["host"], () => undefined);
  return (
    <span {...root}>
      <For each={props.chips}>
        {(chip, index) => (
          <Show
            when={chip.number === true && isNumberOpen()}
            fallback={
              <button
                data-testid="aiBoundary.chip"
                type="button"
                class={[styles["chip"], { [styles["recommended"] ?? ""]: chip.recommended === true, [styles["selected"] ?? ""]: chip.selected === true }]}
                onClick={() => (chip.number === true ? setNumberOpen(true) : props.onPick(index(), chip.label))}
              >
                {chip.label}
              </button>
            }
          >
            <form data-shadow class={styles["form"]} onSubmit={submit}>
              <input
                data-shadow
                class={styles["input"]}
                type="number"
                min={MIN_QUESTION_COUNT}
                max={MAX_QUESTION_COUNT}
                autofocus
                ref={(element) => (input = element)}
                onInput={(event) => event.currentTarget.setCustomValidity("")}
              />
              <button data-testid="aiBoundary.chip" type="submit" class={styles["chip"]}>
                {STR_OK}
              </button>
            </form>
          </Show>
        )}
      </For>
    </span>
  );
}

// A field to search the categories in and choose several of them.
//
// Owns: components/src/categories_input. Consumers: the publish page, an asset's admin page. Cases: categories-input.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { Category, CategoryId } from "../../contract/index";
import { onCapture } from "../../lib/listen";
import { createMutable } from "../../lib/mutable";
import { emitted, routedEffect, routedMemo } from "../../lib/routed";
import { InputAutocompleteOption } from "../input-autocomplete-option/input-autocomplete-option";
import { OverlayContent } from "../overlay-content/overlay-content";
import { OverlayHandle } from "../overlay/overlay-handle";
import { filterCategories, flattenCategories, type CategoryMatch } from "./options";

export interface CategoriesInputProps {
  /** What the field shows while the list is closed; undefined leaves it alone. */
  readonly value: string | undefined;
  readonly placeholder: string;
  /** The tree; read once. */
  readonly categories: readonly Category[];
  readonly selected: ReadonlySet<CategoryId>;
  /** A click on a category, or Enter or Space on it. */
  readonly onToggle: (id: CategoryId) => void;
  /** data-testid of the <input>. */
  readonly testId?: string | undefined;
}

export function CategoriesInput(props: CategoriesInputProps): JSX.Element {
  const all = flattenCategories(props.categories);
  const search = createMutable("");
  // Boxed: a focus while the list is open builds the list again.
  const opened = createMutable<Record<string, never> | null>(null);
  const matches = routedMemo(() => filterCategories(all, search.signal()));
  let input: HTMLInputElement | undefined;
  let list: HTMLElement | undefined;

  // In the next task the list may have the focus.
  const onFocusOut = (): void => {
    setTimeout(() => {
      const isWithin = [input, list].some((element) => element?.matches(":focus-within") === true);
      if (!isWithin) opened.set(null);
    });
  };
  routedEffect(
    () => (opened.signal() === null ? props.value : undefined),
    (value) => {
      if (value !== undefined && input !== undefined) input.value = value;
    },
  );
  let isReturning = false;
  /** The field as it is: a focus from elsewhere starts a new search. */
  const returnToInput = (element: HTMLInputElement): void => {
    isReturning = true;
    element.focus();
    isReturning = false;
  };
  const open = (element: HTMLInputElement, typed: string): void => {
    element.value = typed;
    search.setNeq(typed);
    opened.set({});
  };
  /** The arrows go through the options, and up from the first one to the search; Escape closes the list. */
  const onKey = (event: KeyboardEvent): void => {
    if (input === undefined || (event.key === "Escape" && opened.get() === null)) return;
    if (event.key === "Escape") {
      // A window around it stays open.
      event.stopPropagation();
      returnToInput(input);
      opened.set(null);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (opened.get() === null) {
        open(input, "");
        return;
      }
      const options = [...(list?.querySelectorAll<HTMLElement>('[data-component="InputAutocompleteOption"]') ?? [])];
      const at = options.findIndex((option) => option === document.activeElement);
      if (event.key === "ArrowDown") options[at + 1]?.focus();
      else if (at > 0) options[at - 1]?.focus();
      else if (at === 0) returnToInput(input);
    }
  };
  const attach = (element: HTMLInputElement): void => {
    input = element;
    onCapture("input", (event) => {
      // The closed field shows the chosen ones, which are not what is searched for.
      if (opened.get() === null) open(element, event instanceof InputEvent ? (event.data ?? "") : element.value);
      else search.set(element.value);
    })(element);
    onCapture("focus", () => {
      if (!isReturning) open(element, "");
    })(element);
    onCapture("keydown", onKey, { passive: false })(element);
    onCapture("blur", onFocusOut)(element);
  };

  return (
    <>
      <input ref={attach} placeholder={props.placeholder} data-testid={props.testId} />
      <OverlayHandle>
        <OverlayContent target={() => input?.closest<HTMLElement>('[data-component="InputWrapper"]') ?? input} targetAnchor="bm" contentAnchor="tm" styled>
          <Show when={opened.signal()} keyed>
            {(_opened) => (
              <div
                ref={[(element: HTMLElement) => { list = element; }, onCapture("focusout", onFocusOut), onCapture("keydown", onKey, { passive: false })]}
                style={{ "min-width": `${input?.scrollWidth ?? 0}px`, "max-height": "300px" }}
              >
                <For each={emitted(matches)}>{(match) => <Option match={match} selected={props.selected.has(match.id)} onToggle={props.onToggle} />}</For>
              </div>
            )}
          </Show>
        </OverlayContent>
      </OverlayHandle>
    </>
  );
}

function Option(props: { match: CategoryMatch; selected: boolean; onToggle: (id: CategoryId) => void }): JSX.Element {
  return (
    <InputAutocompleteOption selected={props.selected} onSelected={() => props.onToggle(props.match.id)}>
      {props.match.before}
      <b data-match="">{props.match.match}</b>
      {props.match.after}
    </InputAutocompleteOption>
  );
}

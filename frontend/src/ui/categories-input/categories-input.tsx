// A field to search the categories in and choose several of them.
//
// Owns: components/src/categories_input. Consumer: the publish page. Cases: categories-input.test.tsx.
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
  /** A click on the check box of a category. */
  readonly onToggle: (id: CategoryId) => void;
  /** data-testid of the <input>. */
  readonly testId?: string | undefined;
}

export function CategoriesInput(props: CategoriesInputProps): JSX.Element {
  const all = flattenCategories(props.categories);
  // Legacy behavior: components/src/categories_input/dom.rs:27-33 (PB-Q-_shared-chrome-46): the search stays when the list
  // closes, while the field is emptied on focus, so the list opens again with the earlier search.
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
  const attach = (element: HTMLInputElement): void => {
    input = element;
    onCapture("input", () => search.set(element.value))(element);
    onCapture("focus", () => {
      element.value = "";
      opened.set({});
    })(element);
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
                ref={[(element: HTMLElement) => { list = element; }, onCapture("focusout", onFocusOut)]}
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

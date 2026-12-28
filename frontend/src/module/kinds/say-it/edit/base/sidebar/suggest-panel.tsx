// The suggestions: the teacher says what they are looking for, and ticks the ones to add.
//
// Consumers: ./content-step.tsx. Cases: ../../editor.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import type { SayItPronunciation, WordLanguage } from "../../../../../../contract/index";
import { onCapture } from "../../../../../../lib/listen";
import { ButtonRect } from "../../../../../../ui/button-rect/button-rect";
import { DIR_AUTO } from "../../../../../../ui/direction";
import { ModuleSidebarBody } from "../../../../../shell/edit/components/module-sidebar-body";
import { TextField } from "../../../../../shell/edit/components/text-field";
import { Icon } from "../../../common/icons";
import { countOf, STR_ONE } from "../../../common/texts";
import { addChosen, chosenCount, setPronunciation, type Base } from "../state";
import { askForIdeas, changeWish, MAX_DESCRIPTION, toggleIdea, type SuggestStatus } from "../suggest";
import { Choice } from "./choice";
import styles from "./steps.module.css";

const STR_BACK = "Back";
const STR_WISH = "What are you looking for?";
const STR_WISH_HINT = "Shabbat greetings for first grade";
const STR_LANGUAGE = "Language";
const STR_PRONUNCIATION = "Pronunciation";
const STR_MORE = "More ideas";
const STR_PICK = "Tick the ones you like";
const STR_CHECK = "The vowel marks and transliterations are the AI's work, so check them.";
const STR_LANGUAGES: readonly { readonly value: WordLanguage; readonly name: string }[] = [
  { value: "Hebrew", name: "Hebrew" },
  { value: "English", name: "English" },
];
export const STR_PRONUNCIATIONS: readonly { readonly value: SayItPronunciation; readonly name: string }[] = [
  { value: "Israeli", name: "Israeli" },
  { value: "Ashkenazi", name: "Ashkenazi" },
];
const STR_STATUS: Readonly<Record<SuggestStatus, string>> = {
  idle: "",
  loading: "Thinking of ideas…",
  none: "No more ideas for this. Try describing it in other words.",
  "rate-limited": "That's a lot of ideas! Try again in a little while.",
  failed: "That didn't work. Please try again.",
};
const WISH_ROWS = 3;

export function SuggestPanel(props: { readonly base: Base }): JSX.Element {
  const base = untrack(() => props.base);
  const { suggest, unit, pronunciation } = base;
  const hasIdeas = (): boolean => suggest.ideas.signal().length > 0;
  const isBusy = (): boolean => suggest.status.signal() === "loading";
  const hasWish = (): boolean => suggest.description.signal().trim() !== "";
  return (
    <ModuleSidebarBody>
      <div class={styles["step"]} data-testid="sayIt.suggestions">
        <button type="button" class={styles["back"]} onClick={() => suggest.isOpen.set(false)}>
          <Icon name="back" class={styles["icon"]} />
          {STR_BACK}
        </button>
        <TextField label={STR_WISH} placeholder={STR_WISH_HINT} max={MAX_DESCRIPTION} rows={WISH_ROWS} testId="sayIt.wish" value={suggest.description.signal()} onText={(description) => changeWish(base, { description })} />
        <Choice label={STR_LANGUAGE} options={STR_LANGUAGES} value={suggest.language.signal()} onChange={(language) => changeWish(base, { language })} />
        <Show when={suggest.language.signal() === "Hebrew"}>
          <Choice label={STR_PRONUNCIATION} options={STR_PRONUNCIATIONS} value={pronunciation.signal()} onChange={(value) => setPronunciation(base, value)} />
        </Show>
        <ButtonRect color="blue" kind={hasIdeas() ? "outline" : "filled"} disabled={isBusy() || !hasWish()} testId="sayIt.ask" host={{ ref: onCapture("click", () => void askForIdeas(base)) }}>
          {`Suggest ${STR_ONE[unit.signal()]}s`}
        </ButtonRect>
        <Show when={hasIdeas()}>
          <section aria-label={STR_PICK}>
            <h3 class={styles["heading"]}>{STR_PICK}</h3>
            <ul class={styles["ideas"]}>
              <For each={suggest.ideas.signal()} keyed={false}>
                {(idea, at) => (
                  <li>
                    <label class={styles["idea"]}>
                      <input type="checkbox" form="" checked={idea().isChosen} data-testid="sayIt.idea" onChange={() => toggleIdea(base, at)} />
                      <span class={styles["ideaTexts"]} dir={DIR_AUTO}>
                        <span class={styles["ideaText"]}>{idea().text}</span>
                        <Show when={idea().transliteration !== ""}>
                          <span class={styles["ideaSaid"]}>{idea().transliteration}</span>
                        </Show>
                      </span>
                    </label>
                  </li>
                )}
              </For>
            </ul>
            <Show when={suggest.language.signal() === "Hebrew"}>
              <p class={styles["note"]}>{STR_CHECK}</p>
            </Show>
          </section>
        </Show>
        <p class={styles["status"]} role="status">
          {STR_STATUS[suggest.status.signal()]}
        </p>
        <Show when={hasIdeas()}>
          <div class={styles["ideaButtons"]}>
            <ButtonRect color="blue" disabled={chosenCount(base) === 0} testId="sayIt.addIdeas" host={{ ref: onCapture("click", () => addChosen(base)) }}>
              {chosenCount(base) === 0 ? "Add" : `Add ${countOf(chosenCount(base), unit.signal())}`}
            </ButtonRect>
            <ButtonRect kind="text" color="blue" disabled={isBusy()} testId="sayIt.more" host={{ ref: onCapture("click", () => void askForIdeas(base, true)) }}>
              {STR_MORE}
            </ButtonRect>
          </div>
        </Show>
      </div>
    </ModuleSidebarBody>
  );
}

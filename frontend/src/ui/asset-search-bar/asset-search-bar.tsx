// The search bar for published assets: words, ages and a language (components/src/asset_search_bar/dom/mod.rs and
// elements/src/core/asset-search-bar/search-bar.ts). Consumers: the playlist editor's picker, home, admin.
// Cases: asset-search-bar.test.tsx.
//
// The advanced search stands beside the bar in the old source, but no page ever showed it (dom/mod.rs:134-138).
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import type { AgeRange } from "../../contract/index";
import { unwrapJi } from "../../lib/crash";
import { JIG_LANGUAGES } from "../../lib/languages";
import { onCapture } from "../../lib/listen";
import { getAgeRanges } from "../../lib/metadata";
import { createMutable } from "../../lib/mutable";
import { emitted, routedMemo, routedOnSettled } from "../../lib/routed";
import { ButtonRect } from "../button-rect/button-rect";
import { hostAttrs } from "../host";
import { InputSelectOption } from "../input-select-option/input-select-option";
import { AssetSearchBarSelect } from "./asset-search-bar-select";
import styles from "./asset-search-bar.module.css";
import { toggleAgeRange, type SearchSelected } from "./search-selected";

const STR_ALL_LANGUAGES = "All languages";
const STR_ALL_AGES = "All ages";
const STR_SEARCH = "Search";
const STR_WHAT_ARE_YOU_LOOKING_FOR = "What are you looking for?";

/** The API refuses very long ones. */
const MAX_QUERY_LENGTH = 200;

export interface AssetSearchBarProps {
  /** Read once. */
  selected: SearchSelected;
  /** Enter in the text, or the button. Choosing an age or a language does not search. */
  onSearch: () => void;
}

export function AssetSearchBar(props: AssetSearchBarProps): JSX.Element {
  const { selected } = props;
  const root = hostAttrs("AssetSearchBar", styles["host"], () => undefined);
  const submit = onCapture("submit", (event) => {
    event.preventDefault();
    props.onSearch();
  }, { passive: false });
  let input: HTMLInputElement | undefined;
  const readQuery = onCapture("input", () => selected.query.set(unwrapJi(input).value));
  return (
    <form data-slot="search-bar" ref={submit}>
      <span {...root}>
        <div class={styles["bar"]}>
          <input
            data-slot="query"
            maxlength={MAX_QUERY_LENGTH}
            placeholder={STR_WHAT_ARE_YOU_LOOKING_FOR}
            defaultValue={selected.query.get()}
            ref={[(element) => (input = element), readQuery]}
          />
          <AgeSelect selected={selected} />
          <LanguageSelect selected={selected} />
          <ButtonRect size="regular" host={{ "data-slot": "button", ref: onCapture("click", () => props.onSearch()) }}>
            {STR_SEARCH}
          </ButtonRect>
        </div>
      </span>
    </form>
  );
}

function AgeSelect(props: { selected: SearchSelected }): JSX.Element {
  const { ageRanges } = props.selected;
  // Empty until the metadata has loaded.
  const available = createMutable<readonly AgeRange[]>([]);
  routedOnSettled(() => {
    void getAgeRanges().then((ranges) => available.set(ranges));
  });
  const value = routedMemo(() => {
    const known = available.signal();
    const names = [...ageRanges.signal()].flatMap((id) => known.find((age) => age.id === id)?.display_name ?? []);
    return names.length === 0 ? STR_ALL_AGES : names.join(", ");
  });
  return (
    <AssetSearchBarSelect multiple value={emitted(value)} host={{ "data-slot": "age" }}>
      <InputSelectOption selected={ageRanges.signal().size === 0} onSelected={() => ageRanges.set(new Set())}>
        {STR_ALL_AGES}
      </InputSelectOption>
      <For each={available.signal()}>
        {(age) => (
          <InputSelectOption selected={ageRanges.signal().has(age.id)} onSelected={() => toggleAgeRange(props.selected, age.id)}>
            {age.display_name}
          </InputSelectOption>
        )}
      </For>
    </AssetSearchBarSelect>
  );
}

function LanguageSelect(props: { selected: SearchSelected }): JSX.Element {
  const { language } = props.selected;
  const value = (): string => JIG_LANGUAGES.find(({ code }) => code === language.signal())?.displayName ?? STR_ALL_LANGUAGES;
  const choose = (code: string | null) => (detail: { selected: boolean }): void => {
    if (detail.selected) language.set(code);
  };
  return (
    <AssetSearchBarSelect value={value()} host={{ "data-slot": "language" }}>
      <InputSelectOption selected={language.signal() === null} onSelected={choose(null)}>
        {STR_ALL_LANGUAGES}
      </InputSelectOption>
      <For each={JIG_LANGUAGES}>
        {({ code, displayName }) => (
          <InputSelectOption selected={language.signal() === code} onSelected={choose(code)}>
            {displayName}
          </InputSelectOption>
        )}
      </For>
    </AssetSearchBarSelect>
  );
}

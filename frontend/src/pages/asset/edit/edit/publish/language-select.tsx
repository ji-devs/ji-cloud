// The language of the asset (frontend/apps/crates/entry/asset/edit/src/edit/publish/pre_publish/dom/language.rs).
// Consumer: pre-publish.tsx. Cases: publish.test.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import { JIG_LANGUAGES } from "../../../../../lib/languages";
import { InputSelect } from "../../../../../ui/input-select/input-select";
import { InputSelectOption } from "../../../../../ui/input-select-option/input-select-option";
import { saveDraft } from "./actions";
import { prefilledTag, STR_TAG_FROM_BRIEF, type PublishForm } from "./state";

const STR_LANGUAGE_LABEL = "Language of instruction";
const STR_LANGUAGE_PLACEHOLDER = "Select language";

export function LanguageSelect(props: { /** Read once. */ readonly form: PublishForm }): JSX.Element {
  const { form } = props;
  const { language } = form.asset;
  return (
    <InputSelect
      label={STR_LANGUAGE_LABEL}
      placeholder={STR_LANGUAGE_PLACEHOLDER}
      tag={prefilledTag(form, STR_TAG_FROM_BRIEF)}
      value={JIG_LANGUAGES.find(({ code }) => code === language.signal())?.displayName ?? ""}
      error={form.submissionTried.signal() && language.signal() === ""}
      host={{ "data-slot": "language", "data-testid": "publish.language" }}
    >
      <For each={JIG_LANGUAGES}>
        {({ code, displayName }) => (
          <InputSelectOption
            selected={language.signal() === code}
            onSelected={({ selected }) => {
              if (!selected) return;
              language.set(code);
              saveDraft(form);
            }}
          >
            {displayName}
          </InputSelectOption>
        )}
      </For>
    </InputSelect>
  );
}

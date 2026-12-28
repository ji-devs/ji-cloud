// The fields of registration step 2 and their check
// (frontend/apps/crates/entry/user/src/register/pages/step_2/{state,actions}.rs).
import { unwrapJi } from "../../../../lib/crash";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import { trim } from "../../../../lib/trim";
import type { Step2Data } from "../state";

const STR_REQUIRED = "Required";
const STR_CHOOSE_PLACE = "Please choose a place from the list";

export interface Step2State {
  readonly locationJson: Mutable<string | null>;
  /** The errors are empty while there is none. */
  readonly locationError: Mutable<string>;
  readonly language: Mutable<string | null>;
  readonly languageError: Mutable<string>;
  /** In the order of the clicks. */
  readonly persona: Mutable<readonly string[]>;
  readonly personaError: Mutable<string>;
  readonly organization: Mutable<string | null>;
  readonly terms: Mutable<boolean>;
  readonly termsError: Mutable<string>;
  readonly marketing: Mutable<boolean>;
}

export function createStep2State(): Step2State {
  return {
    locationJson: createMutable<string | null>(null),
    locationError: createMutable(""),
    language: createMutable<string | null>(null),
    languageError: createMutable(""),
    persona: createMutable<readonly string[]>([]),
    personaError: createMutable(""),
    organization: createMutable<string | null>(null),
    terms: createMutable(false),
    termsError: createMutable(""),
    marketing: createMutable(false),
  };
}

/** The trimmed text, or null when nothing is left. */
function nonEmpty(text: string): string | null {
  return trim(text) || null;
}

/** Typing in the location field: the place that was chosen before is not what stands there any more. */
export function typeLocation(state: Step2State): void {
  state.locationJson.set(null);
}

export function chooseLocation(state: Step2State, rawJson: string | null): void {
  state.locationJson.set(rawJson === null ? null : nonEmpty(rawJson));
  evaluateLocationError(state);
}

export function chooseLanguage(state: Step2State, code: string): void {
  state.language.set(code);
  evaluateLanguageError(state);
}

export function selectPersona(state: Step2State, persona: string, selected: boolean): void {
  const chosen = state.persona.get();
  if (chosen.includes(persona) !== selected) state.persona.set(selected ? [...chosen, persona] : chosen.filter((other) => other !== persona));
  evaluatePersonaError(state);
}

export function setOrganization(state: Step2State, text: string): void {
  state.organization.set(nonEmpty(text));
}

export function setTerms(state: Step2State, accepted: boolean): void {
  state.terms.set(accepted);
  evaluateTermsError(state);
}

function evaluateLocationError(state: Step2State): void {
  state.locationError.setNeq(state.locationJson.get() === null ? STR_CHOOSE_PLACE : "");
}

function evaluateTermsError(state: Step2State): void {
  state.termsError.setNeq(state.terms.get() ? "" : STR_REQUIRED);
}

function evaluateLanguageError(state: Step2State): void {
  state.languageError.setNeq(state.language.get() === null ? STR_REQUIRED : "");
}

function evaluatePersonaError(state: Step2State): void {
  state.personaError.setNeq(state.persona.get().length === 0 ? STR_REQUIRED : "");
}

export function submit(state: Step2State, onNext: (data: Step2Data) => void): void {
  evaluateTermsError(state);
  evaluateLanguageError(state);
  evaluatePersonaError(state);
  evaluateLocationError(state);
  const locationJson = state.locationJson.get();
  if (state.termsError.get() !== "" || state.languageError.get() !== "" || state.personaError.get() !== "" || locationJson === null) return;
  onNext({
    locationJson,
    language: unwrapJi(state.language.get()),
    persona: state.persona.get(),
    organization: state.organization.get(),
    marketing: state.marketing.get(),
  });
}

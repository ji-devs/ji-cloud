// The fields of registration step 2 and their check
// (frontend/apps/crates/entry/user/src/register/pages/step_2/{state,actions}.rs).
import { unwrapJi } from "../../../../lib/crash";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import { trim } from "../../../../lib/trim";
import type { Step1Data, Step2Data } from "../state";

const STR_REQUIRED = "Required";

export interface Step2State {
  readonly step1: Step1Data;
  readonly locationJson: Mutable<string | null>;
  readonly locationError: Mutable<boolean>;
  readonly language: Mutable<string | null>;
  readonly languageError: Mutable<boolean>;
  /** In the order of the clicks. */
  readonly persona: Mutable<readonly string[]>;
  readonly personaError: Mutable<boolean>;
  readonly organization: Mutable<string | null>;
  readonly terms: Mutable<boolean>;
  /** Empty: no error. */
  readonly termsError: Mutable<string>;
  readonly marketing: Mutable<boolean>;
}

export function createStep2State(step1: Step1Data): Step2State {
  return {
    step1,
    locationJson: createMutable<string | null>(null),
    locationError: createMutable(false),
    language: createMutable<string | null>(null),
    languageError: createMutable(false),
    persona: createMutable<readonly string[]>([]),
    personaError: createMutable(false),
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

/**
 * Typing in the location field.
 * Legacy behavior: only an empty text drops the chosen place; an edited one keeps it (dom.rs:47-51,
 * PB-Q-user-auth-33).
 */
export function typeLocation(state: Step2State, text: string): void {
  if (nonEmpty(text) === null) state.locationJson.set(null);
}

export function chooseLocation(state: Step2State, rawJson: string | null): void {
  state.locationJson.set(rawJson === null ? null : nonEmpty(rawJson));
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

function evaluateTermsError(state: Step2State): void {
  state.termsError.setNeq(state.terms.get() ? "" : STR_REQUIRED);
}

function evaluateLanguageError(state: Step2State): void {
  state.languageError.setNeq(state.language.get() === null);
}

function evaluatePersonaError(state: Step2State): void {
  state.personaError.setNeq(state.persona.get().length === 0);
}

export function submit(state: Step2State, onNext: (data: Step2Data) => void): void {
  evaluateTermsError(state);
  evaluateLanguageError(state);
  evaluatePersonaError(state);
  const locationJson = state.locationJson.get();
  state.locationError.setNeq(locationJson === null);
  if (state.termsError.get() !== "" || state.languageError.get() || state.personaError.get() || locationJson === null) return;
  onNext({
    step1: state.step1,
    locationJson,
    language: unwrapJi(state.language.get()),
    persona: state.persona.get(),
    organization: state.organization.get(),
    marketing: state.marketing.get(),
  });
}

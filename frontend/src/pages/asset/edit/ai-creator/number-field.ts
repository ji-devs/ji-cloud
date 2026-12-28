// The number of questions that a field holds (elements/src/entry/asset/ai-creator/{widgets.ts:297-309,brief.ts:253-261}).
// Consumers: chips.tsx, row-editor.tsx. Cases: chat-view.test.tsx, brief-panel.test.tsx.
import { MAX_QUESTION_COUNT, MIN_QUESTION_COUNT } from "./brief";

const STR_OUT_OF_RANGE = "Pick a number from 5 to 50";

/** The rounded number, or undefined with a message at the field. The browser itself refuses most other values before this. */
export function readCount(input: HTMLInputElement): number | undefined {
  const value = Math.round(Number(input.value.trim()));
  if (Number.isFinite(value) && value >= MIN_QUESTION_COUNT && value <= MAX_QUESTION_COUNT) return value;
  input.setCustomValidity(STR_OUT_OF_RANGE);
  input.reportValidity();
  return undefined;
}

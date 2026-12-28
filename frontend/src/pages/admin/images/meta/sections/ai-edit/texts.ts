// The texts the workspace makes from a session (status_line, thinking_label, busy_label, cost_note and details_toggle of
// admin/src/images/meta/sections/ai_edit/dom.rs, format_usd of shared/rust/src/domain/image/ai_edit.rs).
//
// Consumers: ai-edit.tsx, messages.tsx, image-ai-edit-chat.tsx. Cases: texts.test.ts.
import type { ImageAiRun, ImageAiSession } from "../../../../../../contract/index";
import { currentOf } from "./state";

const STR_THINKING = "Thinking";
const STR_WORKING_OUT = "Working out the change";
const STR_ASKING_START = "Asking the assistant";
const STR_FREE = "Nothing was charged.";

/** Micro-dollars as dollars: "$0.13", and "$0.035" for what is no whole cent. */
export function formatUsd(micro: number): string {
  if (micro % 10_000 === 0) return `$${(micro / 1_000_000).toFixed(2)}`;
  // An exact half (sixteenths of a dollar) goes to the even digit, as Rust rounds; toFixed rounds it up.
  const isHalf = micro % 62_500 === 0 && (micro / 62_500) % 2 !== 0;
  const thousandths = Math.floor(micro / 1_000);
  return `$${(isHalf ? (thousandths + (thousandths % 2)) / 1_000 : micro / 1_000_000).toFixed(3)}`;
}

export const costNote = ({ cost_micro_usd }: ImageAiRun): string => (cost_micro_usd === 0 ? STR_FREE : `This turn cost ${formatUsd(cost_micro_usd)}.`);

export function statusLine(session: ImageAiSession): string {
  const count = session.variations.filter(({ is_source }) => !is_source).length;
  return `Showing ${currentOf(session)?.label ?? ""} · ${count} version${count === 1 ? "" : "s"}`;
}

/** The words beside the moving dots, which stand for the ellipsis. */
export function thinkingLabel(status: string | null): string {
  const words = (status ?? "").trim().replace(/…+$/, "").replace(/(?:\.\.\.)+$/, "");
  return words === "" || words.startsWith(STR_ASKING_START) ? STR_THINKING : words;
}

/** The words over the picture. */
export function busyLabel(status: string | null): string {
  const label = thinkingLabel(status);
  return label === STR_THINKING ? STR_WORKING_OUT : label;
}

/** What a run sent to the image services: each call and its instruction or prompt. */
export const detailsOf = ({ service_calls }: ImageAiRun): string =>
  service_calls
    .map(({ service, summary, prompt }) => (prompt === undefined ? summary : `${summary}\n${service === "gemini" ? "Instruction" : "Prompt"}: ${prompt}`))
    .join("\n\n");

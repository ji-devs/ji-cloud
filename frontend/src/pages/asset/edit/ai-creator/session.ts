// What the AI Creator keeps in sessionStorage (frontend/apps/crates/entry/asset/edit/src/ai_creator/building.rs:27-80): the
// summary of a build, with its brief, so that a reload of the editor still has it. The format is the contract's; storage that
// cannot be used counts as empty.
//
// Consumers: build.ts, building.ts. Cases: chat.test.ts, building.test.tsx.
import {
  aiCreatorBriefStorageKey,
  aiCreatorJobStorageKey,
  decodeAiCreatorBrief,
  decodeAiCreatorJobSummary,
  encodeAiCreatorBrief,
  encodeAiCreatorJobSummary,
  type AiCreatorJobId,
  type AiCreatorJobSummary,
  type AssessReviewBrief,
  type JigId,
} from "../../../../contract/index";
import { rethrowIfCrash } from "../../../../lib/crash";

/** Every failure is ignored: the page then works without what is kept here. */
function withStorage<T>(use: (storage: Storage) => T): T | undefined {
  try {
    return use(window.sessionStorage);
  } catch (error) {
    rethrowIfCrash(error);
    return undefined;
  }
}

export function saveJobSummary(jobId: AiCreatorJobId, summary: AiCreatorJobSummary): void {
  withStorage((storage) => storage.setItem(aiCreatorJobStorageKey(jobId), encodeAiCreatorJobSummary(summary)));
}

export function loadJobSummary(jobId: AiCreatorJobId): AiCreatorJobSummary | undefined {
  return decodeAiCreatorJobSummary(withStorage((storage) => storage.getItem(aiCreatorJobStorageKey(jobId))) ?? null);
}

export function removeJobSummary(jobId: AiCreatorJobId): void {
  withStorage((storage) => storage.removeItem(aiCreatorJobStorageKey(jobId)));
}

/** What the chat of a JIG has collected, for when the page is loaded again. */
export function saveBrief(jigId: JigId, brief: AssessReviewBrief): void {
  withStorage((storage) => storage.setItem(aiCreatorBriefStorageKey(jigId), encodeAiCreatorBrief(brief)));
}

export function loadBrief(jigId: JigId): AssessReviewBrief | undefined {
  return decodeAiCreatorBrief(withStorage((storage) => storage.getItem(aiCreatorBriefStorageKey(jigId))) ?? null);
}

export function removeBrief(jigId: JigId): void {
  withStorage((storage) => storage.removeItem(aiCreatorBriefStorageKey(jigId)));
}

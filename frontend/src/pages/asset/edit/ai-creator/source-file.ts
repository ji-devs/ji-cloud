// The upload of a source (POST /v1/ai-creator/source/file?name=&kind=): the raw bytes, with the name and the kind in the
// query (frontend/apps/crates/entry/asset/edit/src/ai_creator/actions.rs:556-577).
// Consumer: sources.ts. Cases: chat.test.ts.
import { isAborted, type Result, type SourceFileQuery, type SourceResponse } from "../../../../contract/index";
import { api } from "../../../../lib/api";

/** A failure is the status of the answer; 0 without one. */
export async function uploadSourceFile(file: File, query: SourceFileQuery): Promise<Result<SourceResponse, number>> {
  const answer = await api.uploadFileWithAuthAbortable("ai_creator.SourceFile", {}, file, query, null);
  if (isAborted(answer)) return { ok: false, error: 0 };
  return answer.result.ok ? answer.result : { ok: false, error: answer.status };
}

// The Body functions over all kinds, for pages and asset apps (module code goes through its kind's strategy object).
//
// Copies `impl Body` of shared/rust/src/domain/module/body.rs: new and convert_to_body. Body::is_complete has no
// frontend caller; Body::kind is bodyToBodyByKind of the contract.
// Used by: the JIG editor (add a module, use a module's content as another kind) and the creation of a resource.
// Checked by: module-body.test.ts against contract/generated/fixtures/module-body.json.
import { bodyByKindToBody, bodyToBodyByKind, type Body, type ModuleKind, type Result } from "../../contract/index";
import { cannotConvert } from "./body";
import { cardQuizBodyExt } from "./card-quiz";
import { flashcardsBodyExt } from "./flashcards";
import { defaultLegacyModuleData } from "./legacy";
import { matchingBodyExt } from "./matching";
import { memoryBodyExt } from "./memory";
import { defaultResourceCoverContent } from "./resource-cover";

/** Body::new: the kind's ModuleData::default(). */
export function newBody(kind: ModuleKind): Body {
  switch (kind) {
    case "Legacy":
      return bodyByKindToBody({ kind, data: defaultLegacyModuleData() });
    case "ResourceCover":
      // Only this kind's default has content (resource_cover.rs:17-24).
      return bodyByKindToBody({ kind, data: { content: defaultResourceCoverContent() } });
    default:
      return bodyByKindToBody({ kind, data: { content: null } });
  }
}

/** Body::convert_to_body. Only the four card kinds convert; every other source is the Err of the Rust defaults. */
export function convertToBody(body: Body, kind: ModuleKind): Result<Body, string> {
  const source = bodyToBodyByKind(body);
  switch (source.kind) {
    case "Memory":
      return memoryBodyExt.convertToBody(source.data, kind);
    case "Matching":
      return matchingBodyExt.convertToBody(source.data, kind);
    case "Flashcards":
      return flashcardsBodyExt.convertToBody(source.data, kind);
    case "CardQuiz":
      return cardQuizBodyExt.convertToBody(source.data, kind);
    default:
      return cannotConvert(kind);
  }
}

// The only import surface of the API contract: everything outside src/contract imports from here
// (build-utils/check-source.mjs enforces it).
//
// Owns: nothing of its own; it selects what the generated contract, the typed client, the adapters and the
// frontend-owned wire shapes (wire/index.ts) offer.
// Consumers: lib (api, auth, routes, storage) and every layer above it.
export type * from "./generated/types";
export { endpoints } from "./generated/endpoints";
export type { EndpointKey } from "./generated/endpoints";
export * as fixtures from "./generated/fixtures";
export { LIMIT_DEFAULTS } from "./generated/limit-defaults";
export {
  createClient,
  isAborted,
} from "./client";
export type {
  Aborted,
  Answer,
  ApiResult,
  Client,
  ClientEnv,
  FetchError,
  PathParams,
  Req,
  Res,
  Result,
  UploadError,
  WithStatus,
} from "./client";
export { qsEncode, rustNumberDisplay } from "./query";
export { PanicError, rethrowIfCrash, UnwrapJiError } from "./crash";
export {
  bodyByKindToBody,
  bodyToBodyByKind,
  cardQuizBody,
  coverBody,
  dragDropContentToWire,
  dragDropBody,
  embedBody,
  alefBetWheelBody,
  htmlPackageBody,
  shoreshWheelBody,
  digSiteBody,
  sayItBody,
  findAnswerBody,
  flashcardsBody,
  jigPlaySessionToWire,
  legacyBody,
  tracingBody,
  wordPuzzlesBody,
  matchingBody,
  memoryBody,
  moduleAssistToModuleAssistUi,
  posterBody,
  resourceCoverBody,
  tappingBoardBody,
  videoBody,
} from "./adapters";
export type { BodyByKind, ModuleAssistUi } from "./adapters";
export * from "./wire/index";

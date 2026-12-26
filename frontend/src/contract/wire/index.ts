// The frontend-owned wire shapes: the only hand-written schema of the contract (documentation/docs/frontend/contract.md).
//
// Owns: the shapes that live in frontend code rather than in shared/rust, each with golden fixtures captured from
// the old build (fixtures/) and fixture tests in both directions:
//   - frame messages (iframe.ts), audio mixer messages (audio-mixer.ts) and the Legacy GIF worker (gif-worker.ts),
//     with the serde-wasm-bindgen sender form and receiver tolerance (serde-wasm-bindgen.ts, wasm-form.ts);
//   - the WysiwygValue JSON stored in design text stickers (wysiwyg.ts);
//   - the Route value and its to_string / from_url table (routes.ts, fixtures/routes.json);
//   - every localStorage, sessionStorage and URL-hash value (storage.ts).
// frontend/config/themes.json and fonts.json are the only copies. The embed sticker's
// Vimeo player messages follow Vimeo's own protocol and are typed with that port.
// Names never repeat a name of generated/types.ts. Consumers: lib (iframe, audio, routes, storage, api,
// analytics), the module shells and systems, through src/contract/index.ts.
// Cases: none of its own (the consuming slices add them). The fixtures were captured from the old build; the
// contract guide says how.
export { fromWireJson, type WireJson } from "./wire-value.ts";
export { parseUuid, SwbDecodeError, tryDecode, type Schema, type SchemaValue } from "./serde-wasm-bindgen.ts";
export type { WasmForm, WasmModuleAssist } from "./wasm-form.ts";
export {
  ASSESS_REVIEW_DEAL_PARAM,
  ASSESS_REVIEW_SEED_PARAM,
  assessReviewDealFromParams,
  assessReviewDealToParams,
  assessReviewSeedU32,
  assetPlayerToPlayerPopup,
  emptyMessage,
  envelope,
  iframeReceivers,
  jigToModulePlayerMessage,
  moduleToAssetEditorMessage,
  moduleToJigEditorMessage,
  moduleToJigPlayerMessage,
  type AssessReviewDeal,
  type AssetPlayerToPlayerPopup,
  type JigToModulePlayerMessage,
  type Key,
  type KeyEvent,
  type ModuleToAssetEditorMessage,
  type ModuleToJigEditorMessage,
  type ModuleToJigPlayerMessage,
  type VideoPlaybackId,
} from "./iframe.ts";
export { JI_MESSAGE, readJiMessage, type JiAnswer, type JiEvent, type JiMessage } from "./ji-message.ts";
export {
  audioMessageFromTop,
  audioMessageToTop,
  audioMixerReceivers,
  type AudioHandleId,
  type AudioMessageFromTop,
  type AudioMessageToTop,
  type PlayAudioMessage,
} from "./audio-mixer.ts";
export {
  gifWorkerReceivers,
  type FrameInfo,
  type GifWorkerEvent,
  type GifWorkerFrameRequest,
  type GifWorkerFrameResponse,
} from "./gif-worker.ts";
export {
  createWysiwygValue,
  emptyRendererValue,
  extractWysiwygText,
  wysiwygRendererText,
  type WysiwygAlign,
  type WysiwygElement,
  type WysiwygElementType,
  type WysiwygLeaf,
} from "./wysiwyg.ts";
export * from "./storage.ts";
export {
  parseThemeColor,
  tryDecodeThemeConfigs,
  type ThemeConfig,
  type ThemeConfigs,
} from "./themes.ts";
export { tryDecodeFontConfigs, type FontConfigs } from "./fonts.ts";
export type * from "./routes.ts";
export * as wireFixtures from "./fixtures/index.ts";

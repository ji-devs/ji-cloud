// The typed goldens of the frontend-owned wire shapes, for the tests of the code that produces or reads them
// (lib/iframe, lib/audio, lib/routes, module/systems/text). The JSON files beside them are the goldens; each
// mirror equals its JSON file (checked by the *.test.ts files one directory up).
// Consumers: tests only. Cases: none.
export * as audioMixerMessages from "./audio-mixer-messages.ts";
export * as gifWorkerMessages from "./gif-worker-messages.ts";
export * as iframeMessages from "./iframe-messages.ts";
export * as routeTable from "./routes.ts";
export * as wysiwygValues from "./wysiwyg.ts";

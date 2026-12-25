// The <panic-message> element: what a panic leaves on screen in overlay mode, lib/crash plainPanic
// (frontend/elements/src/core/panic/panic-message.ts).
//
// Owns: the element class, its content and its registration. External contract: the tag name
// (backend/screenshot/index.js:213-216 looks for it: the only custom element that is left) and the body markup the crash
// writes, exactly `<panic-message></panic-message>` (utils/src/panic_hook.rs:18-22). The content lives in a shadow root (panic-message.ts:8, a LitElement), so
// `document.body.innerHTML` stays that exact string after the element upgrades.
// Consumers: ui/crash-boundary.tsx registers it for the page. Cases: ui/panic-message.test.ts.
import { mediaUrl, REMOTE_TARGET } from "../lib/env";

export const PANIC_MESSAGE_TAG = "panic-message";

export const STR_HEADER_OOPS = "Oops!";
export const STR_HEADER = "There is a problem";
export const STR_RELOAD = "Please reload the page";

/** img-ui path of the picture (panic-message.ts:52); img-ui resolves it under the media host's /ui. */
export const PANIC_IMAGE_PATH = "core/panic/disconnected.webp";

// The element's own rules (panic-message.ts:12-40, including the first `background-color: red` of .main, which
// the later declaration overrides), then the two elements it rendered, each as a wrapper with the host rules and
// the inner element with the shadow rules: img-ui (core/images/ui.ts:10-18) and button-rect with its defaults
// color "red", kind "filled", size "regular" (core/buttons/rectangle.ts:24-28, :30-35, :67-70, :80-83, :89-91,
// :95-98, :104-118).
export const PANIC_MESSAGE_STYLE = `
:host {
  position: fixed;
  height: 100dvh;
  width: 100vw;
  background-color: #00000040;
  display: grid;
  place-content: center;
}
.main {
  background-color: red;
  display: grid;
  justify-content: center;
  row-gap: 64px;
  background-color: #ffffff;
  border-radius: 16px;
  box-shadow: rgb(0 0 0 / 25%) 0px 3px 16px 0px;
  padding: 64px;
  justify-items: center;
}
h1 {
  font-weight: 500;
  font-size: 32px;
  color: var(--dark-blue-5);
}
h1 .oops {
  font-weight: 700;
}
.img-ui img {
  display: inherit;
  width: inherit;
  height: inherit;
  max-width: inherit;
  max-height: inherit;
  object-fit: inherit;
  object-position: inherit;
}
.button-rect {
  cursor: pointer;
  display: inline-grid;
  place-content: center;
  --color: var(--main-red);
  background-color: var(--color);
  color: #ffffff;
  font-size: 14px;
  border-radius: 16px;
}
.button-rect:hover {
  --color: var(--dark-red-1);
}
.button-rect .inner {
  all: unset;
  user-select: none;
  color: inherit;
  display: flex;
  align-items: center;
  column-gap: 5px;
  font-weight: 600;
  height: 32px;
  padding-inline: 16px;
}
.button-rect .inner:focus-visible {
  outline: solid 2px var(--dark-blue-3);
  outline-offset: 2px;
  border-radius: 20px;
}
`;

/** The picture's URL: mediaUi(path) = `${media}/ui/${path}` (frontend/ts-utils/path.ts:11, config.ts:21-29). */
export function panicImageUrl(mediaOrigin: string = mediaUrl(REMOTE_TARGET)): string {
  return `${mediaOrigin}/ui/${PANIC_IMAGE_PATH}`;
}

/** Fills the element's shadow root. `reload` runs on a click anywhere on the button-rect equivalent. */
export function buildPanicMessage(root: ShadowRoot, imageUrl: string, reload: () => void): void {
  const doc = root.ownerDocument;
  const style = doc.createElement("style");
  style.textContent = PANIC_MESSAGE_STYLE;
  const main = doc.createElement("div");
  main.className = "main";
  const h1 = doc.createElement("h1");
  const oops = doc.createElement("span");
  oops.className = "oops";
  oops.textContent = STR_HEADER_OOPS;
  // The Lit template has whitespace between the two parts of the heading (panic-message.ts:48-51).
  h1.append(oops, ` ${STR_HEADER}`);
  const imgUi = doc.createElement("span");
  imgUi.className = "img-ui";
  const img = doc.createElement("img");
  // CORS only when the picture is on another origin (core/images/ui.ts:75-79).
  if (new URL(imageUrl, doc.baseURI).origin !== new URL(doc.baseURI).origin) img.crossOrigin = "anonymous";
  img.draggable = true;
  img.src = imageUrl;
  imgUi.append(img);
  // button-rect: a non-focusable host carrying the colours, around a focusable <button class="inner"> whose
  // `all: unset` removes the user-agent button styles (core/buttons/rectangle.ts:158-169). The
  // click listener is on the host, where the Lit @click on button-rect is (panic-message.ts:53).
  const buttonRect = doc.createElement("span");
  buttonRect.className = "button-rect";
  const inner = doc.createElement("button");
  inner.type = "button";
  inner.className = "inner";
  inner.textContent = STR_RELOAD;
  buttonRect.append(inner);
  buttonRect.addEventListener("click", reload);
  main.append(h1, imgUi, buttonRect);
  root.append(style, main);
}

/**
 * Defines <panic-message> once per document. A plain custom element, not a Solid component: the crash writes the
 * tag through innerHTML (lib/crash.ts) after the Solid tree is gone, so the browser must upgrade it on its own.
 * The module/legacy/edit bundle never defines it: its elements bundle is a stub without
 * core/panic/panic-message (frontend/elements/src/_bundles/module/legacy/edit/imports.ts:1), so a panic there
 * leaves an empty, unstyled element; that entry passes definePanicMessage={false} to the boundary. Every other
 * Rust app's bundle defines it (module/legacy/play through _sub-bundles/all.ts:2, module/legacy/play/imports.ts:2).
 */
export function definePanicMessage(registry: CustomElementRegistry = customElements): void {
  if (registry.get(PANIC_MESSAGE_TAG) !== undefined) return;
  registry.define(
    PANIC_MESSAGE_TAG,
    class PanicMessage extends HTMLElement {
      connectedCallback(): void {
        if (this.shadowRoot !== null) return;
        buildPanicMessage(this.attachShadow({ mode: "open" }), panicImageUrl(), () => location.reload());
      }
    },
  );
}

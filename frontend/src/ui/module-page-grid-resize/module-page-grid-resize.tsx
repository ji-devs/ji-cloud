// The page of a module editor's edit steps: sidebar, header, the 16:9 stage, footer and an overlay layer.
//
// Owns: elements/src/core/module-page/grid-resize.ts: measuring the stage (lib/stage), the CSS variables on :root, and
// hiding the whole page until the fonts are ready (the stage has no size before that, so nothing is reported).
// Consumers: module/shell/edit/entry/entry.tsx. Cases: module-page.test.tsx.
import type { JSX } from "@solidjs/web";
import { createSignal } from "solid-js";
import { routedOnSettled } from "../../lib/routed";
import { setResizeOnDocumentRoot, STAGE_EDIT, STAGE_LEGACY, STAGE_PLAYER, startResizer, type ResizeInfo } from "../../lib/stage";
import { documentFonts } from "../../lib/themes";
import { hostAttrs, type HostProps } from "../host";
import bg from "../styles/bg-blue.module.css";
import styles from "./module-page-grid-resize.module.css";

export interface ModulePageGridResizeProps {
  /** The 4:3 stage. Read once for the stage size. Default false. */
  readonly legacy?: boolean | undefined;
  /** The stage scrolls. Default false. */
  readonly scrollable?: boolean | undefined;
  /** The player's stage size. Read once. Default false. */
  readonly preview?: boolean | undefined;
  /** The fonts to load before the page shows; all of them when absent. */
  readonly fontFamilies?: readonly string[] | undefined;
  readonly sidebar?: JSX.Element;
  readonly header?: JSX.Element;
  readonly main?: JSX.Element;
  readonly footer?: JSX.Element;
  readonly overlay?: JSX.Element;
  /** The stage has a new size. :root already carries it; the caller writes setResizeInfo. */
  readonly onModuleResize?: ((info: ResizeInfo) => void) | undefined;
  readonly host?: HostProps | undefined;
}

/** Only Chrome has it: there a selection cannot leave the shadow root it starts in. */
const SELECTION_STAYS_IN_SHADOW_ROOT = "getSelection" in ShadowRoot.prototype;
/** Only Safari has it: there a double click where no text is marks the next text it finds, which it seeks in the same root. */
const SEEKS_TEXT_IN_ROOT = "GestureEvent" in window;

/** The boxes of the page itself, and everything in the sidebar, on the stage and in the footer. */
const EMPTY_PLACES =
  ":scope > div, :scope > div > aside, :scope > div > aside *, :scope > div > main, :scope > div > main > *, :scope > div > main > :not(header) *";
/** The canvas, from which a drag in Safari marks nothing. Around it is the rest of the stage's row. */
const CANVAS = ":scope > div > main > div > div";
const ON_STAGE = `${CANVAS}, ${CANVAS} *`;
/** The page around the canvas. */
const MARGIN = ":scope > div, :scope > div > main, :scope > div > main > div";
/** The stage and the page around it, from which a double click marks nothing. The sidebar and the header have words of their own to find. */
const AROUND_STAGE = `${MARGIN}, :scope > div > main > footer, :scope > div > main > footer *, ${ON_STAGE}`;
const FIELDS = "input, textarea, select, [contenteditable]";

function isEmptyPlace(page: HTMLElement, target: EventTarget | null, places: string): boolean {
  if (target === page) return true;
  if (!(target instanceof Element) || target.closest(FIELDS) !== null) return false;
  if ([...target.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.nodeValue?.trim() !== "")) return false;
  return [...page.querySelectorAll(places)].includes(target);
}

/**
 * In Chrome a drag from an empty part of the page selects no text, and in Safari neither a drag from the stage nor a double
 * click on it or beside it does. In Firefox they do, but a double click beside the stage does not mark what is on it. That is
 * what the browsers make of boxes in a shadow root of their own
 * (elements/src/core/module-page/grid-resize.ts:135-162).
 */
function noSelectionFromEmptyPlaces(page: HTMLElement): void {
  if (!SELECTION_STAYS_IN_SHADOW_ROOT && !SEEKS_TEXT_IN_ROOT) {
    page.addEventListener("mousedown", (event) => {
      if (event.button !== 0 || event.detail < 2 || !isEmptyPlace(page, event.target, MARGIN)) return;
      // The first press has put the caret at the nearest content, whose word this one would mark.
      const nearest = document.getSelection()?.anchorNode ?? null;
      if (page.querySelector(CANVAS)?.contains(nearest) !== true) return;
      event.preventDefault();
      // A prevented press does not move the focus; the old page's press took it from the stage.
      const focused = document.activeElement;
      if (focused instanceof HTMLElement && focused !== document.body && page.contains(focused)) focused.blur();
    }, { capture: true });
    return;
  }
  let fromEmptyPlace = false;
  // Only while the button is down: "select all" from the keyboard selects the page. No mouseup follows a native drag, a
  // context menu or a window that lost the focus.
  const release = (): void => { fromEmptyPlace = false; };
  page.addEventListener("mousedown", (event) => {
    fromEmptyPlace = event.button === 0 && (SELECTION_STAYS_IN_SHADOW_ROOT
      ? isEmptyPlace(page, event.target, EMPTY_PLACES)
      : isEmptyPlace(page, event.target, event.detail > 1 ? AROUND_STAGE : ON_STAGE));
    for (const end of ["mouseup", "dragend", "contextmenu"]) window.addEventListener(end, release, { capture: true, once: true });
    // Not in the capture phase, where the blur of the element that loses the focus to this press would come here too.
    window.addEventListener("blur", release, { once: true });
  }, { capture: true });
  page.addEventListener("selectstart", (event) => {
    if (!fromEmptyPlace) return;
    event.preventDefault();
    // The browser keeps the selection that is there when a new one is prevented.
    document.getSelection()?.removeAllRanges();
  }, { capture: true });
}

export function ModulePageGridResize(props: ModulePageGridResizeProps): JSX.Element {
  let main!: HTMLElement;
  let canvas!: HTMLDivElement;
  const [canvasWidth, setCanvasWidth] = createSignal<number>();
  const [fontsLoaded, setFontsLoaded] = createSignal(false);

  routedOnSettled(() => {
    const stage = props.legacy === true ? STAGE_LEGACY : props.preview === true ? STAGE_PLAYER : STAGE_EDIT;
    const cancelResize = startResizer({ stage, canvas, around: main.children }, (info) => {
      setResizeOnDocumentRoot(info);
      setCanvasWidth(info.width);
      props.onModuleResize?.(info);
    });
    const fonts = documentFonts();
    const loading = props.fontFamilies === undefined ? fonts.loadAllFonts() : fonts.loadFonts(props.fontFamilies);
    void loading.then(() => setFontsLoaded(true));
    return cancelResize;
  });

  const root = hostAttrs("ModulePageGridResize", `${bg["bgBlue"]} ${styles["host"]}`, () => props.host);
  return (
    <span
      {...root}
      ref={noSelectionFromEmptyPlaces}
      data-scrollable={props.scrollable === true ? "" : undefined}
      data-fontsloaded={fontsLoaded() ? "" : undefined}
    >
      <div class={styles["grid"]}>
        <aside data-shadow class={styles["aside"]}>{props.sidebar}</aside>
        <main ref={main} class={styles["main"]} style={{ "--canvas-width": canvasWidth() === undefined ? undefined : `${canvasWidth()}px` }}>
          <header class={styles["beside"]}>{props.header}</header>
          <div class={styles["stage"]}>
            <div ref={canvas} data-shadow class={styles["canvas"]} data-testid="moduleEditor.stage">
              {props.main}
            </div>
          </div>
          <footer class={styles["beside"]}>{props.footer}</footer>
        </main>
      </div>
      <div class={styles["overlay"]}>{props.overlay}</div>
    </span>
  );
}

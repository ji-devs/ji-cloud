// The row of Hebrew typing helpers: the Tanakh (Sefaria), automatic pointing (Dicta) and the on-screen keyboard.
//
// Owns: components/src/hebrew_buttons and elements/src/core/hebrew-buttons/hebrew-buttons.ts. At most one popup is open
// in the page: opening one closes those of every other row through the window event below.
// With a field, the popup opens next to it and in place: the page's OverlayContainer is behind modal dialogs, and some
// pages have none.
// Consumers: ui/lists, groups/cards/edit/main/pair, module/systems/instructions, pages/kids, pages/classroom.
// Cases: hebrew-buttons.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { onCapture, onWindowCapture } from "../../lib/listen";
import { createMutable } from "../../lib/mutable";
import { routedEffect } from "../../lib/routed";
import { hostAttrs, type HostProps } from "../host";
import { OverlayContainer } from "../overlay-container/overlay-container";
import { OverlayContent, type OverlayPlacement } from "../overlay-content/overlay-content";
import { OverlayDrag } from "../overlay-drag/overlay-drag";
import { OverlayHandle } from "../overlay/overlay-handle";
import styles from "./hebrew-buttons.module.css";
import { HebrewInputsAction, type HebrewPopup } from "./hebrew-inputs-action";
import { HebrewInputsClosablePopup } from "./hebrew-inputs-closable-popup";
import { HebrewInputsIframe } from "./hebrew-inputs-iframe";
import { HebrewKeyboard } from "./hebrew-keyboard";

// External contract: the two sites the helpers embed.
const SEFARIA_URL = "https://www.sefaria.org/texts/Tanakh";
const SEFARIA_IFRAME_WIDTH = 700;
const DICTA_URL = "https://embed.dicta.org.il/";
const DICTA_IFRAME_WIDTH = 550;
/** px; leaves room for the popup's close button, which sticks out (hebrew_buttons/dom.rs:19-20). */
const POPUP_MARGIN = 20;

/** Dispatched on the window when a helper is clicked (hebrew_buttons/state.rs:79). */
const HEBREW_BUTTON_OPENED = "hebrew-button-opened";

declare global {
  interface WindowEventMap {
    [HEBREW_BUTTON_OPENED]: Event;
  }
}

/** full: all three; reveal: the keyboard alone until the row is hovered or a popup is open; keyboard-only. */
export type HebrewButtonsKind = "full" | "reveal" | "keyboard-only";

export interface HebrewButtonsProps {
  /** Default "full". Read once. */
  kind?: HebrewButtonsKind | undefined;
  /** Called with false once the row is there, then each time a popup opens or closes. */
  onOpenToggle?: ((open: boolean) => void) | undefined;
  /**
   * The field to type into, asked for at each click and when a popup opens; the popup opens next to the row while there
   * is none. Whether the prop is there is read once.
   */
  field?: (() => HTMLElement | null | undefined) | undefined;
  host?: HostProps | undefined;
}

export function HebrewButtons(props: HebrewButtonsProps): JSX.Element {
  const root = hostAttrs("HebrewButtons", styles["host"], () => props.host);
  // Boxed: a second click on the same helper makes a new popup.
  const active = createMutable<{ readonly popup: HebrewPopup } | null>(null);
  let element: HTMLElement | undefined;

  routedEffect(
    () => active.signal() !== null,
    (open) => props.onOpenToggle?.(open),
  );
  onWindowCapture(HEBREW_BUTTON_OPENED, () => active.setNeq(null));

  // The keyboard types into whatever has the focus, which a click on a button takes away.
  const focusField = (): void => props.field?.()?.focus();
  // Under the field, or above it if there is no room.
  const placement = (): PopupPlacement =>
    props.field === undefined
      ? { target: () => element, contentAnchor: "rt" }
      : { target: () => props.field?.() ?? element, targetAnchor: "br", contentAnchor: "tr", marginX: POPUP_MARGIN, marginY: POPUP_MARGIN };
  // Legacy behavior: components/src/hebrew_buttons/actions.rs:10-21 (PB-Q-text-17): the event closes this row's own popup
  // too, so a click on the open helper opens it again instead of closing it.
  const onActionClick = (popup: HebrewPopup): void => {
    window.dispatchEvent(new Event(HEBREW_BUTTON_OPENED));
    active.set(active.get()?.popup === popup ? null : { popup });
    focusField();
  };
  const onClose = (): void => {
    focusField();
    active.set(null);
  };
  const action = (popup: HebrewPopup): JSX.Element => (
    <HebrewInputsAction
      kind={popup}
      active={active.signal()?.popup === popup}
      host={{ ref: onCapture("click", () => onActionClick(popup)) }}
    />
  );
  const isFull = (): boolean => {
    const kind = props.kind ?? "full";
    return kind === "full" || (kind === "reveal" && active.signal() !== null);
  };

  return (
    <span
      {...root}
      ref={(host) => {
        element = host;
      }}
      data-full={isFull() ? "" : undefined}
    >
      <Show when={(props.kind ?? "full") !== "keyboard-only"}>
        <span class={styles["fullOnly"]}>
          {action("sefaria")}
          <div class={styles["divider"]} />
          {action("dicta")}
          <div class={styles["divider"]} />
        </span>
      </Show>
      {/* Before the button of the keyboard, also in the Tab order (hebrew_buttons/dom.rs:39-41, hebrew-buttons.ts slots). */}
      <Show when={active.signal()} keyed>
        {(opened) => (
          <Show
            when={props.field !== undefined}
            fallback={
              <OverlayHandle>
                <Popup popup={opened.popup} placement={placement()} onClose={onClose} />
              </OverlayHandle>
            }
          >
            <OverlayContainer>
              <Popup popup={opened.popup} placement={placement()} isAtField onClose={onClose} />
            </OverlayContainer>
          </Show>
        )}
      </Show>
      {action("keyboard")}
    </span>
  );
}

type PopupPlacement = Pick<OverlayPlacement, "target" | "targetAnchor" | "contentAnchor" | "marginX" | "marginY">;

function Popup(props: { popup: HebrewPopup; placement: PopupPlacement; isAtField?: boolean; onClose: () => void }): JSX.Element {
  // At a field the layer around the popup may be narrower than the popup.
  const host = (): HostProps | undefined => (props.isAtField === true ? { style: { width: "max-content" } } : undefined);
  if (props.popup === "keyboard") {
    return (
      <OverlayDrag {...props.placement} keepInside={props.isAtField} host={{ "data-testid": "hebrew.drag" }}>
        <HebrewInputsClosablePopup onClose={props.onClose} host={host()}>
          <HebrewKeyboard />
        </HebrewInputsClosablePopup>
      </OverlayDrag>
    );
  }
  const [src, width] = props.popup === "dicta" ? [DICTA_URL, DICTA_IFRAME_WIDTH] : [SEFARIA_URL, SEFARIA_IFRAME_WIDTH];
  return (
    <OverlayContent marginX={POPUP_MARGIN} marginY={POPUP_MARGIN} {...props.placement}>
      <HebrewInputsClosablePopup onClose={props.onClose} host={host()}>
        <HebrewInputsIframe src={src} width={width} />
      </HebrewInputsClosablePopup>
    </OverlayContent>
  );
}

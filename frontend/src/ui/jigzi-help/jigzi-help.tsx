// The jiggling gear that explains a page: its tooltip opens by itself after a moment, or on a click, until the user asks
// not to see it again.
//
// Owns: components/src/jigzi_help and elements/src/core/help/jigzi-help.ts. Consumers: the module picker, the module
// editors' header. Cases: jigzi-help.test.tsx.
// External contract: localStorage `tooltip-<showId>` = "hidden" keeps the tooltip closed on later visits.
import type { JSX } from "@solidjs/web";
import { createSignal, Show } from "solid-js";
import { rethrowIfCrash, unwrapOkJi } from "../../lib/crash";
import { onCapture } from "../../lib/listen";
import { emitted, routedMemo, routedOnSettled } from "../../lib/routed";
import { getLocalStorage } from "../../lib/storage";
import { ButtonRect } from "../button-rect/button-rect";
import { hostAttrs, type HostProps } from "../host";
import { ImgUi } from "../img-ui/img-ui";
import { OverlayTooltipInfo } from "../overlay-tooltip-info/overlay-tooltip-info";
import { OverlayHandle } from "../overlay/overlay-handle";
import styles from "./jigzi-help.module.css";

/** components/src/jigzi_help/actions.rs:10 */
export const INFO_TOOLTIP_DELAY_MS = 1_500;
const MARGIN_X = 20;
const STR_NO_SHOW_AGAIN = "I don't want help";
const HIDDEN = "hidden";

export interface JigziHelpProps {
  title: string;
  body: string;
  /** The help's id in localStorage. "debug" ignores "I don't want help". */
  showId: string;
  /** An action before "I don't want help", built each time the tooltip opens. */
  action?: (() => JSX.Element) | undefined;
  host?: HostProps | undefined;
}

export function JigziHelp(props: JigziHelpProps): JSX.Element {
  const host = hostAttrs("JigziHelp", styles["host"], () => props.host);
  const [isShown, setIsShown] = createSignal(false);
  // Undefined until the user decides on this page: what an earlier visit stored counts.
  const [isClosed, setIsClosed] = createSignal<boolean>();
  const isStoredClosed = routedMemo(() => unwrapOkJi(getLocalStorage()).getItem(storageKey(props.showId)) === HIDDEN);
  const showTooltip = routedMemo(() => isShown() && !(isClosed() ?? isStoredClosed()));

  routedOnSettled(() => {
    const timer = setTimeout(() => setIsShown(true), INFO_TOOLTIP_DELAY_MS);
    return () => clearTimeout(timer);
  });

  const closeForGood = () => {
    if (props.showId === "debug") return;
    setIsClosed(true);
    const storage = unwrapOkJi(getLocalStorage());
    try {
      storage.setItem(storageKey(props.showId), HIDDEN);
    } catch (error) {
      rethrowIfCrash(error);
    }
  };

  return (
    <span
      {...host}
      ref={onCapture("click", () => {
        // Legacy behavior: components/src/jigzi_help/dom.rs:41-44 (PB-Q-_shared-chrome-41): with the tooltip open, the
        // mousedown of this click has just closed it, so the gear cannot be used to close it.
        setIsClosed(false);
        setIsShown(true);
      })}
    >
      <ImgUi path="module/_common/edit/header/jiggling-gear.png" host={{ class: styles["gear"] }} />{" "}
      <Show when={emitted(showTooltip) === true}>{help(props, () => setIsShown(false), closeForGood)}</Show>
    </span>
  );
}

function help(props: JigziHelpProps, onClose: () => void, closeForGood: () => void): JSX.Element {
  let target: HTMLSpanElement | undefined;
  return (
    <span ref={target}>
      <OverlayHandle>
        <OverlayTooltipInfo
          marginX={MARGIN_X}
          target={() => target}
          targetAnchor="br"
          contentAnchor="oppositeV"
          title={props.title}
          body={props.body}
          closeable
          strategy="track"
          onClose={onClose}
          actions={
            <>
              <Show when={props.action !== undefined}>
                <span data-slot="actions">{props.action?.()}</span>
              </Show>
              <ButtonRect kind="text" color="green" host={{ "data-slot": "actions", style: { "margin-left": "auto" }, ref: onCapture("click", closeForGood) }}>
                {STR_NO_SHOW_AGAIN}
              </ButtonRect>
            </>
          }
        />
      </OverlayHandle>
    </span>
  );
}

function storageKey(showId: string): string {
  return `tooltip-${showId}`;
}

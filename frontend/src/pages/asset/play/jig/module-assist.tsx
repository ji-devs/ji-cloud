// The button that shows a module's assist again, and the assist's popup
// (frontend/apps/crates/entry/asset/play/src/jig/dom.rs:304-425). An assist that is only a sound has no popup.
// Consumers: jig-player. Cases: jig-player.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { onCapture } from "../../../../lib/listen";
import { createMutable } from "../../../../lib/mutable";
import { ButtonIcon } from "../../../../ui/button-icon/button-icon";
import { ButtonRect, type ButtonRectColor, type ButtonRectKind } from "../../../../ui/button-rect/button-rect";
import { ImgUi } from "../../../../ui/img-ui/img-ui";
import { OverlayTooltipInfo } from "../../../../ui/overlay-tooltip-info/overlay-tooltip-info";
import { OverlayTooltipNoop } from "../../../../ui/overlay-tooltip-noop/overlay-tooltip-noop";
import { OverlayHandle } from "../../../../ui/overlay/overlay-handle";
import { playAssistAudio, showAssist } from "./actions";
import { isAudioOnly, type JigPlayerState, type PlayModuleAssist } from "./state";
import { assistText } from "./view";

const STR_REPEAT = "Repeat";
const STR_OK = "OK";

export interface ModuleAssistProps {
  /** Read once. */
  state: JigPlayerState;
  /** Read once: another assist is another instance. */
  assist: PlayModuleAssist;
}

/**
 * Whether the button's listener sees an enter or a leave: its own, and those of its light child, the icon. Neither event
 * is composed, so those of what the two components are made of stayed in their shadow trees.
 */
function isSeen({ target, currentTarget }: PointerEvent): boolean {
  return target === currentTarget || (target instanceof HTMLElement && target.dataset["component"] === "ImgUi");
}

export function ModuleAssist(props: ModuleAssistProps): JSX.Element {
  const { state, assist } = props;

  const button = (text: string, icon: string, kind: ButtonRectKind, color: ButtonRectColor, style: JSX.CSSProperties, onClick: () => void): JSX.Element => {
    const hover = createMutable(false);
    // Legacy behavior: the capture phase also sees the icon's own events, so the hover look is lost when the pointer goes
    // from the icon to the text (frontend/apps/crates/entry/asset/play/src/jig/dom.rs:364-365,394-395,
    // PB-T070-play-assist-hover-lost).
    const setHover = (isOver: boolean) => (event: PointerEvent): void => {
      if (isSeen(event)) hover.setNeq(isOver);
    };
    return (
      <ButtonRect
        kind={kind}
        color={color}
        size="regular"
        host={{
          "data-slot": "actions",
          style,
          ref: [onCapture("pointerenter", setHover(true)), onCapture("pointerleave", setHover(false)), onCapture("click", onClick)],
        }}
      >
        <ImgUi path={`jig/play/${icon}${hover.signal() ? "-hover" : ""}.svg`} host={{ style: { height: "24px" } }} />
        {text}
      </ButtonRect>
    );
  };

  const popup = (target: HTMLElement | undefined): JSX.Element => {
    const placement = { target, marginX: -16, targetAnchor: "br", contentAnchor: "oppositeV", strategy: "track" } as const;
    const close = (): void => showAssist(state, false);
    if (isAudioOnly(assist)) return <OverlayTooltipNoop {...placement} onClose={close} />;
    return (
      <OverlayTooltipInfo
        {...placement}
        centeredContent={true}
        size="large"
        color="dark-blue"
        closeable={true}
        body={assistText(assist)}
        onClose={close}
        actions={
          <>
            <Show when={assist.audio !== undefined}>
              {/* No rule for this color: the text takes the inherited one. */}
              {button(STR_REPEAT, "icon-repeat", "text", "black", {}, () => playAssistAudio(state))}
            </Show>
            {button(STR_OK, "icon-thumbsup", "filled", "blue", { "margin-left": "auto" }, close)}
          </>
        }
      />
    );
  };

  const overlay = (): JSX.Element => {
    let target: HTMLSpanElement | undefined;
    return (
      <span ref={(element) => (target = element)}>
        <OverlayHandle>{popup(target)}</OverlayHandle>
      </span>
    );
  };

  return (
    <span data-slot="module-assist">
      <ButtonIcon
        iconPath="jig/play/icn-instructions.svg"
        iconHoverPath="jig/play/icn-instructions-hover.svg"
        host={{ style: { width: "30px", height: "30px" }, ref: onCapture("click", () => showAssist(state, true)) }}
      />
      <Show when={state.moduleAssistVisible.signal()}>
        {overlay()}
      </Show>
    </span>
  );
}

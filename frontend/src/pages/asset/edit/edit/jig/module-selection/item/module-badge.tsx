// A small picture on a module card with a tooltip while the pointer is on it: "supports scoring" or "automatically
// generated" (frontend/apps/crates/entry/asset/edit/src/edit/jig/module_selection/item/dom.rs:40-141).
// Consumer: module-selection-item.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { createMutable } from "../../../../../../../lib/mutable";
import { ImgUi } from "../../../../../../../ui/img-ui/img-ui";
import { OverlayHandle } from "../../../../../../../ui/overlay/overlay-handle";
import { OverlayTooltipInfo } from "../../../../../../../ui/overlay-tooltip-info/overlay-tooltip-info";
import { followHover } from "./follow-hover";

export interface ModuleBadgeProps {
  readonly slot: "extra-left" | "extra-right";
  readonly path: string;
  readonly hoverPath?: string | undefined;
  readonly tooltip: string;
}

export function ModuleBadge(props: ModuleBadgeProps): JSX.Element {
  const hover = createMutable(false);
  let element: HTMLElement | undefined;
  return (
    <>
      <ImgUi
        path={props.path}
        hoverPath={props.hoverPath}
        draggable={false}
        host={{
          ref: (host) => {
            element = host;
            followHover(host, hover);
          },
          "data-slot": props.slot,
        }}
      />
      <Show when={hover.signal()}>
        <OverlayHandle>
          <OverlayTooltipInfo
            target={element}
            color="light-orange"
            targetAnchor="bm"
            contentAnchor="tm"
            closeable={false}
            strategy="track"
            removeMargins
            bodySlot={
              <span data-slot="body" style={{ color: "var(--dark-gray-6)" }}>
                {props.tooltip}
              </span>
            }
          />
        </OverlayHandle>
      </Show>
    </>
  );
}

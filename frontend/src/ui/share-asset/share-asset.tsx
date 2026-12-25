// An element that opens the ways to share an asset in a popup beside it.
//
// Owns: components/src/share_asset and elements/src/core/share-jig. Consumers: ui/asset-card, the JIG player's
// sidebar, the publish pages. Cases: share-asset.test.tsx.
// External contract: inside a player popup's frame, the popup's X is hidden while a view is open.
import type { JSX } from "@solidjs/web";
import { Match, Show, Switch, untrack } from "solid-js";
import type { Asset } from "../../contract/index";
import { isInIframe, postToPlayerPopup } from "../../lib/iframe";
import { unwrapJi } from "../../lib/crash";
import { onCapture } from "../../lib/listen";
import { routedEffect, routedOnCleanup } from "../../lib/routed";
import { hostAttrs, type HostProps } from "../host";
import { OverlayContent } from "../overlay-content/overlay-content";
import { OverlayHandle } from "../overlay/overlay-handle";
import { QrDialog } from "../qr-dialog/qr-dialog";
import { ShareCode } from "./share-code";
import { ShareEmbed } from "./share-embed";
import { ShareMain } from "./share-main";
import { assetJig, createShareState } from "./state";

export interface ShareAssetProps {
  /** Read once. */
  asset: Asset;
  /** What opens the popup. */
  anchor: JSX.Element;
  /** Whether a view is open: at the start and on every change. */
  onActiveChange?: ((active: boolean) => void) | undefined;
  host?: HostProps | undefined;
}

export function ShareAsset(props: ShareAssetProps): JSX.Element {
  let root: HTMLSpanElement | undefined;
  const host = hostAttrs("ShareAsset", undefined, () => props.host);
  const state = createShareState(untrack(() => props.asset));
  const { activePopup } = state;
  routedEffect(
    () => ({ active: activePopup.signal() !== undefined }),
    ({ active }) => {
      if (isInIframe()) postToPlayerPopup({ CloseButtonShown: !active });
      props.onActiveChange?.(active);
    },
  );
  routedOnCleanup(() => {
    if (isInIframe()) postToPlayerPopup({ CloseButtonShown: true });
  });
  // Legacy behavior: components/src/share_asset/dom.rs:73-90 (PB-Q-_shared-chrome-73): a mouse click on the anchor
  // of an open popup closes it on mousedown and opens it again on click.
  const toggle = () => activePopup.set(activePopup.get() === undefined ? "main" : undefined);
  return (
    <span {...host} ref={(element) => (root = element)}>
      <span style={{ display: "flex" }} ref={onCapture("click", toggle)}>
        {props.anchor}
      </span>
      <OverlayHandle>
        <OverlayContent target={() => root} contentAnchor="oppositeH" targetAnchor="tr" onClose={() => activePopup.set(undefined)}>
          <Switch>
            <Match when={activePopup.signal() === "main"}>
              <ShareMain state={state} />
            </Match>
            <Match when={activePopup.signal() === "code"}>
              <ShareCode state={state} />
            </Match>
            <Match when={activePopup.signal() === "embed"}>
              <ShareEmbed state={state} />
            </Match>
          </Switch>
        </OverlayContent>
      </OverlayHandle>
      {/* Outside a card that turns or cuts off what is in it. */}
      <OverlayHandle>
        <Show when={state.qrDialog.signal()} keyed>
          {(qr) => (
            <QrDialog
              code={qr.code}
              jigName={unwrapJi(assetJig(state.asset)).jigData.displayName}
              codeName={qr.codeName}
              onClose={() => state.qrDialog.set(undefined)}
            />
          )}
        </Show>
      </OverlayHandle>
    </span>
  );
}

// The page of a module player's bundle: the player of the kind when the URL is a player URL of that kind, else nothing.
//
// Owns: entry/module/<kind>/play/src/router.rs, the same for every kind. Consumers: entries/module/<kind>/play.
// Cases: router.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { routeAssetIdToAssetId } from "../../../../lib/asset-id";
import { createMutable } from "../../../../lib/mutable";
import { routedEffect } from "../../../../lib/routed";
import { routeFromUrl, routerUrlSignal } from "../../../../lib/routes";
import { PageNotFound } from "../../../../ui/page-message/page-message";
import { PageBody } from "../entry/entry";
import type { GenericState, PlayBase, PlayKind } from "../entry/state";
import { createState } from "./state";

export interface PlayRouterProps<RawData, Mode, Step, Base extends PlayBase> {
  /** Read once per URL. */
  readonly kind: PlayKind<RawData, Mode, Step, Base>;
}

export function PlayRouter<RawData, Mode, Step, Base extends PlayBase>(props: PlayRouterProps<RawData, Mode, Step, Base>): JSX.Element {
  const url = routerUrlSignal();
  const app = createMutable<GenericState<RawData, Mode, Step, Base> | undefined>(undefined);
  routedEffect(
    () => routeFromUrl(url()),
    (route) => {
      if (typeof route !== "object" || !("Module" in route) || !("Play" in route.Module)) return;
      const [routeKind, assetId, moduleId] = route.Module.Play;
      if (routeKind === props.kind.kind) app.set(createState(props.kind, routeAssetIdToAssetId(assetId), moduleId));
    },
  );
  return (
    <Show when={app.signal()} keyed fallback={<Show when={routeFromUrl(url()) === "NotFound"}><PageNotFound /></Show>}>
      {(state) => <PageBody state={state} />}
    </Show>
  );
}

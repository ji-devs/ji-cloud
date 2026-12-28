// The page of a module editor's bundle: the editor of the kind when the URL is an editor URL of that kind, else
// nothing.
//
// Owns: entry/module/<kind>/edit/src/router.rs, the same for every kind; the kind gives what its state.rs create_state
// did. Consumers: the entry of every module/<kind>/edit bundle. Cases: router.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { AssetId, ModuleId, ModuleKind } from "../../../../contract/index";
import { routeAssetIdToAssetId } from "../../../../lib/asset-id";
import { createMutable } from "../../../../lib/mutable";
import { routedEffect } from "../../../../lib/routed";
import { routeFromUrl, routerUrlSignal } from "../../../../lib/routes";
import { PageNotFound } from "../../../../ui/page-message/page-message";
import { PageBody } from "../entry/entry";
import type { GenericState } from "../entry/state";
import type { BaseExt } from "../entry/strategy";

export interface EditRouterProps<RawData, Mode, Step, Base extends BaseExt<Step>> {
  readonly kind: ModuleKind;
  /** Called once per editor URL; the state starts to load at once. */
  readonly createState: (assetId: AssetId, moduleId: ModuleId) => GenericState<RawData, Mode, Step, Base>;
}

export function EditRouter<RawData, Mode, Step, Base extends BaseExt<Step>>(props: EditRouterProps<RawData, Mode, Step, Base>): JSX.Element {
  const url = routerUrlSignal();
  const app = createMutable<GenericState<RawData, Mode, Step, Base> | undefined>(undefined);
  routedEffect(
    () => routeFromUrl(url()),
    (route) => {
      if (typeof route !== "object" || !("Module" in route) || !("Edit" in route.Module)) return;
      const [routeKind, assetId, moduleId] = route.Module.Edit;
      if (routeKind === props.kind) app.set(props.createState(routeAssetIdToAssetId(assetId), moduleId));
    },
  );
  return (
    <Show when={app.signal()} keyed fallback={<Show when={routeFromUrl(url()) === "NotFound"}><PageNotFound /></Show>}>
      {(state) => <PageBody state={state} />}
    </Show>
  );
}

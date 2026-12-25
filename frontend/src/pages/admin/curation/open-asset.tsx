// Finds the asset whose details are asked for in the list, else loads its draft
// (frontend/apps/crates/entry/admin/src/jig_curation/dom.rs:29-42, actions.rs:119-139).
//
// Consumers: the JIG, playlist and resource curation. Cases: curation.test.tsx.
//
// Legacy behavior: details opened from the table hold the published data and are the table's own record; opened by
// their URL they hold the draft, which is asked for even when the list has the asset, as that is still loading
// (jig_curation/actions.rs:119-130, PB-Q-admin-curation-11, PB-Q-admin-curation-12, PB-Q-admin-curation-13).
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { createAsyncLoader } from "../../../lib/async-loader";
import { panic } from "../../../lib/crash";
import type { EditableAsset } from "../../../lib/editable-asset";
import { createMutable } from "../../../lib/mutable";
import { routedOnCleanup } from "../../../lib/routed";
import type { CurationState } from "./state";

export interface OpenAssetProps<A extends EditableAsset, O extends string> {
  state: CurationState<A, O>;
  /** Read once. */
  id: string;
  children: (asset: A) => JSX.Element;
}

export function OpenAsset<A extends EditableAsset, O extends string>(props: OpenAssetProps<A, O>): JSX.Element {
  const { state, id } = props;
  const asset = createMutable<A | null>(state.assets.get().find((listed) => listed.id === id) ?? null);
  const loader = createAsyncLoader();
  if (asset.get() === null) {
    loader.load(async (run, client) => {
      const draft = await run(state.kind.getDraft?.(client, id) ?? Promise.resolve(null));
      if (draft === null) panic("not yet implemented");
      asset.set(draft);
    });
  }
  // A signal made of a future drops it with the element.
  routedOnCleanup(() => loader.cancel());
  return (
    <span>
      <Show when={asset.signal()} keyed>
        {(opened) => props.children(opened)}
      </Show>
    </span>
  );
}

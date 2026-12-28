// Loads the draft of the asset whose details are asked for: what is saved goes into the draft, so the live texts of the
// table must not be shown here.
//
// Consumers: the JIG, playlist and resource curation. Cases: curation.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { createAsyncLoader } from "../../../lib/async-loader";
import type { EditableAsset } from "../../../lib/editable-asset";
import { createMutable } from "../../../lib/mutable";
import { routedOnCleanup } from "../../../lib/routed";
import { PageFailed } from "../../../ui/page-message/page-message";
import { WindowLoaderBlock } from "../../../ui/window-loader-block/window-loader-block";
import type { CurationState } from "./state";

export interface OpenAssetProps<A extends EditableAsset, O extends string> {
  state: CurationState<A, O>;
  /** Read once. */
  id: string;
  children: (asset: A) => JSX.Element;
}

export function OpenAsset<A extends EditableAsset, O extends string>(props: OpenAssetProps<A, O>): JSX.Element {
  const { state, id } = props;
  const asset = createMutable<A | null>(null);
  const loader = createAsyncLoader();
  const load = (): void =>
    loader.load(async (run, client) => {
      asset.set(await run(state.kind.getDraft?.(client, id) ?? Promise.resolve(null)));
    });
  load();
  routedOnCleanup(() => loader.cancel());
  return (
    <span>
      <WindowLoaderBlock visible={loader.isLoading()} />
      <Show
        when={asset.signal()}
        keyed
        fallback={
          <Show when={!loader.isLoading()}>
            <PageFailed onRetry={load} />
          </Show>
        }
      >
        {(opened) => props.children(opened)}
      </Show>
    </span>
  );
}

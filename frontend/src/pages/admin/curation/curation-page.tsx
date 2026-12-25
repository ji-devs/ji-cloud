// A curation page: the table, or the details of one asset, under one loading cover
// (frontend/apps/crates/entry/admin/src/{jig,playlist,resource,course}_curation/dom.rs).
//
// Consumers: pages/admin/*-curation. Cases: curation.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { EditableAsset } from "../../../lib/editable-asset";
import { emitted, routedMemo } from "../../../lib/routed";
import { WindowLoaderBlock } from "../../../ui/window-loader-block/window-loader-block";
import { loadData } from "./actions";
import type { CurationState } from "./state";

export interface CurationPageProps<A extends EditableAsset, O extends string> {
  /** Read once. */
  state: CurationState<A, O>;
  table: () => JSX.Element;
  details: (id: string) => JSX.Element;
}

export function CurationPage<A extends EditableAsset, O extends string>(props: CurationPageProps<A, O>): JSX.Element {
  const { state } = props;
  loadData(state);
  const shown = routedMemo<{ readonly id: string | null }>(() => ({ id: state.openId.signal() }));
  return (
    <span data-component="CurationPage">
      <WindowLoaderBlock visible={state.loader.isLoading()} />
      <Show when={emitted(shown)} keyed>
        {({ id }) => (id === null ? props.table() : props.details(id))}
      </Show>
    </span>
  );
}

// A curation page: the table, or the details of one asset, under one loading cover.
//
// Consumers: pages/admin/*-curation. Cases: curation.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { EditableAsset } from "../../../lib/editable-asset";
import { emitted, routedEffect, routedMemo } from "../../../lib/routed";
import { PageFailed } from "../../../ui/page-message/page-message";
import { WindowLoaderBlock } from "../../../ui/window-loader-block/window-loader-block";
import { loadList, loadMeta } from "./actions";
import type { CurationState } from "./state";

export interface CurationPageProps<A extends EditableAsset, O extends string> {
  /** Read once. */
  state: CurationState<A, O>;
  /** The asset whose details show; null: the table, which keeps its page, order and search meanwhile. */
  openId: string | null;
  /** The table shows none of the names. Read once. */
  hasNoMetadata?: boolean | undefined;
  table: () => JSX.Element;
  details: (id: string) => JSX.Element;
}

export function CurationPage<A extends EditableAsset, O extends string>(props: CurationPageProps<A, O>): JSX.Element {
  const { state } = props;
  if (props.hasNoMetadata !== true) loadMeta(state);
  const openId = routedMemo(() => props.openId);
  routedEffect(openId, (id) => {
    if (id === null && state.isStale.get()) loadList(state);
  });
  return (
    <span data-component="CurationPage">
      <WindowLoaderBlock visible={state.loader.isLoading() || state.saving.signal() > 0} />
      <Show
        when={emitted(openId)}
        keyed
        fallback={
          <Show when={state.hasFailed.signal()} fallback={props.table()}>
            <PageFailed onRetry={() => loadList(state)} />
          </Show>
        }
      >
        {(id) => props.details(id)}
      </Show>
    </span>
  );
}

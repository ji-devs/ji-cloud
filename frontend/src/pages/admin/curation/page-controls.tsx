// Previous, the page select and Next of a curation table.
// Consumers: pages/admin/*-curation. Cases: curation.test.tsx.
import type { JSX } from "@solidjs/web";
import type { EditableAsset } from "../../../lib/editable-asset";
import { emitted, routedMemo } from "../../../lib/routed";
import { PageControls } from "../tables/page-controls";
import { goToPage } from "./actions";
import type { CurationState } from "./state";

export interface CurationPageControlsProps<A extends EditableAsset, O extends string> {
  state: CurationState<A, O>;
}

export function CurationPageControls<A extends EditableAsset, O extends string>(props: CurationPageControlsProps<A, O>): JSX.Element {
  const page = (): number => props.state.activePage.signal();
  const pages = routedMemo<{ readonly count: number } | undefined>(() => {
    const count = props.state.totalPages.signal();
    // An empty list has one page, too
    return count === null ? undefined : { count: Math.max(count, 1) };
  });
  return (
    <PageControls
      activePage={page()}
      pages={emitted(pages)}
      isNextDisabled={page() + 1 >= (emitted(pages)?.count ?? 0)}
      onGoToPrevious={() => goToPage(props.state, props.state.activePage.get() - 1)}
      onGoToNext={() => goToPage(props.state, props.state.activePage.get() + 1)}
      onGoToPage={(target) => goToPage(props.state, target)}
    />
  );
}

// The categories an image is in, as a tree: a category shows while it or one below it is ticked (render_report of
// admin/src/images/meta/sections/common/categories.rs). Consumers: the categories and summary sections.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import type { CategoryId } from "../../../../../contract/index";
import type { Mutable } from "../../../../../lib/mutable";
import { ReportTree } from "../../../../../ui/report-tree/report-tree";
import { isSelectedBelow, type TreeCategory } from "./tree-category";

export interface CategoryReportProps {
  selected: Mutable<ReadonlySet<CategoryId>>;
  category: TreeCategory;
  isChild?: boolean | undefined;
}

export function CategoryReport(props: CategoryReportProps): JSX.Element {
  return (
    <ReportTree
      isChild={props.isChild}
      host={{ style: { display: isSelectedBelow(props.selected.signal(), props.category) ? "block" : "none" } }}
      content={<div data-slot="content">{props.category.name}</div>}
    >
      <div data-slot="children">
        <For each={props.category.children}>{(child) => <CategoryReport selected={props.selected} category={child} isChild />}</For>
      </div>
    </ReportTree>
  );
}

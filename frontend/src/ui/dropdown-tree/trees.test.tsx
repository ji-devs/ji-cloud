import { flush } from "solid-js";
import { afterEach, expect, it, vi } from "vitest";
import { createMutable } from "../../lib/mutable";
import { ButtonExpand } from "../button-expand/button-expand";
import { CardBlue } from "../card-blue/card-blue";
import { HorizontalFull } from "../horizontal-full/horizontal-full";
import { click, get, mount, unmountAll } from "../overlay/testing";
import { ReportTree } from "../report-tree/report-tree";
import { UnderlinedTitle } from "../underlined-title/underlined-title";
import { DropdownTree } from "./dropdown-tree";
import styles from "./dropdown-tree.module.css";

afterEach(unmountAll);

const has = (name: string, from: Record<string, string> = styles): boolean => document.querySelector(`.${from[name] ?? "missing"}`) !== null;
const picture = (): string => get("img", HTMLImageElement).src.replace(/^.*\//, "");

it("the arrow opens and closes a row, and the caller too", () => {
  const expanded = createMutable(false);
  mount(() => <DropdownTree expanded={expanded.signal()} hasChildren content={<b>row</b>}><i>below</i></DropdownTree>);
  const arrow = (): HTMLElement => get(`.${styles["arrow"] ?? ""}`, HTMLElement);
  expect([picture(), has("closed"), has("childrenVisible"), get("i", HTMLElement).textContent]).toEqual(["chevron-right-grey.svg", true, false, "below"]);
  click(arrow());
  expect([picture(), has("expanded"), has("childrenVisible")]).toEqual(["chevron-circle-down-green.svg", true, true]);
  click(get("b", HTMLElement));
  expect(has("expanded")).toBe(true);
  expanded.set(false);
  flush();
  expect([has("expanded"), has("childrenHidden")]).toEqual([false, true]);
  click(arrow());
  click(arrow());
  expect(has("expanded")).toBe(false);
});

it("a row below another has a line and neither frame nor arrow; mode none has no frame", () => {
  mount(() => <DropdownTree isChild content="row" />);
  expect([has("marker"), has("indentChild"), has("container"), has("arrow")]).toEqual([true, true, false, false]);
  unmountAll();
  mount(() => <DropdownTree containerMode="none" content="row" />);
  expect([has("marker"), has("indentRoot"), has("container")]).toEqual([false, true, false]);
});

it("the button for all rows turns by itself and reports it", () => {
  const onToggle = vi.fn();
  mount(() => <ButtonExpand onToggle={onToggle} />);
  const pictures = [picture()];
  click(get("img", HTMLElement));
  pictures.push(picture());
  click(get("img", HTMLElement));
  pictures.push(picture());
  expect(pictures).toEqual(["collapse-all.svg", "expand-all.svg", "collapse-all.svg"]);
  expect(onToggle.mock.calls).toEqual([[{ value: true }], [{ value: false }]]);
});

it("the parts without state show what they are given", () => {
  mount(() => (
    <CardBlue>
      <UnderlinedTitle title="Report"><u>more</u></UnderlinedTitle>
      <HorizontalFull color="blue" />
      <ReportTree content={<b>top</b>}><ReportTree isChild content={<i>leaf</i>} /></ReportTree>
    </CardBlue>
  ));
  const title = get('[data-component="UnderlinedTitle"]', HTMLElement);
  expect([title.title, get("h1", HTMLElement).textContent, title.contains(get("u", HTMLElement))]).toEqual(["Report", "Report", true]);
  const [top, leaf] = document.querySelectorAll('[data-component="ReportTree"]');
  expect([top?.contains(leaf ?? null), top?.textContent, leaf?.textContent]).toEqual([true, "topleaf", "leaf"]);
});

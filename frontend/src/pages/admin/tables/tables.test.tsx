import { afterEach, expect, it } from "vitest";
import { component, mount, unmountAll } from "../../../ui/overlay/testing";
import { TableOrderBy } from "./order-by";
import { TablePagination } from "./pagination";
import { TableLine } from "./table-line";

afterEach(unmountAll);

it("puts the page select between Previous and Next, whatever their order", () => {
  mount(() => (
    <TablePagination next={<b>next</b>} back={<b>back</b>}>
      <b>1</b>
    </TablePagination>
  ));
  expect([...component("TablePagination").children].map((child) => child.textContent)).toEqual(["Page", "back", "1", "next"]);
});

it("names the order", () => {
  mount(() => <TableOrderBy>Created</TableOrderBy>);
  expect(component("TableOrderBy").textContent).toBe("Sort byCreated");
});

it("shades the even lines", () => {
  mount(() => (
    <>
      <TableLine>odd</TableLine>
      <TableLine even>even</TableLine>
    </>
  ));
  expect([...document.querySelectorAll('[data-component="TableLine"]')].map((line) => line.hasAttribute("data-even"))).toEqual([false, true]);
});

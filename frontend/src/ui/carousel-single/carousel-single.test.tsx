import { afterEach, expect, it, vi } from "vitest";
import { component, get, mount, unmountAll } from "../overlay/testing";
import { CarouselSingle, type CarouselSingleHandle } from "./carousel-single";

afterEach(unmountAll);

it("goes one page from the page it was scrolled to, also past the ends", () => {
  let handle: CarouselSingleHandle | undefined;
  const pages: number[] = [];
  mount(() => (
    <CarouselSingle handle={(api) => (handle = api)} onActivePageChange={({ activePage }) => pages.push(activePage)}>
      <i data-slot="page" />
    </CarouselSingle>
  ));
  Object.defineProperty(component("CarouselSingle"), "clientWidth", { value: 100 });
  const scroller = get('[data-component="CarouselSingle"] > div', HTMLElement);
  const scroll = vi.fn();
  scroller.scroll = scroll;
  handle?.back();
  scroller.scrollLeft = 190;
  scroller.dispatchEvent(new Event("scroll"));
  handle?.forward();
  handle?.back();
  expect(pages).toEqual([2]);
  expect(scroll.mock.calls).toEqual([-100, 300, 100].map((left) => [{ left, behavior: "smooth" }]));
});

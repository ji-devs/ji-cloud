import { afterEach, expect, it } from "vitest";
import { finishImagePath, JigPlayDonePopup } from "./jig-play-done-popup";
import { component, find, mount } from "./testing";

let dispose: (() => void) | undefined;
afterEach(() => dispose?.());

function show(view: Parameters<typeof mount>[0]): HTMLElement {
  const page = mount(view);
  dispose = page.dispose;
  return find(page.container, component("JigPlayDonePopup"));
}

it.each([
  [undefined, "jig-finish.gif"],
  [0, "jig-finish-tryagain.gif"],
  [1, "jig-finish-bronze.gif"],
  [33, "jig-finish-bronze.gif"],
  [34, "jig-finish-silver.gif"],
  [66, "jig-finish-silver.gif"],
  [67, "jig-finish.gif"],
  [150, "jig-finish.gif"],
])("shows for %s percent the image %s", (percentage, image) => {
  expect(finishImagePath(percentage)).toBe(`entry/jig/play/${image}`);
});

it("shows the score with the percentage, and the review list with user text in its own direction", () => {
  const popup = show(() => <JigPlayDonePopup score={300} percentage={75} reviewItems={[{ question: "שלום", answer: "peace" }]} />);
  expect(find(popup, "h3").textContent).toBe("SCORE");
  expect(find(popup, "h2").textContent).toBe("300 (75%)");
  expect(popup.hasAttribute("data-reviewing")).toBe(true);
  expect([...popup.querySelectorAll("li span")].map((span) => [span.getAttribute("dir"), span.textContent])).toEqual([["auto", "שלום"], ["auto", "peace"]]);
});

it("shows neither a score nor a list without them, but a score of 0", () => {
  const popup = show(() => <JigPlayDonePopup reviewItems={[]} />);
  expect(popup.querySelectorAll("h2, h3, h4")).toHaveLength(0);
  expect(popup.hasAttribute("data-reviewing")).toBe(false);
  dispose?.();
  expect(find(show(() => <JigPlayDonePopup score={0} />), "h2").textContent?.trim()).toBe("0");
});

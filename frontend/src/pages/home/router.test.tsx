import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { SearchQueryParams } from "../../contract/index";
import { goToUrl } from "../../lib/routes";
import { mount, unmountAll } from "../../ui/overlay/testing";
import { HomeRouter } from "./router";

vi.mock("../../ui/page-header/page-header", () => ({ PageHeader: () => <i>header</i> }));
vi.mock("../../ui/page-footer/page-footer", () => ({ PageFooter: () => <i>footer</i> }));
vi.mock("./home/home", () => ({ Home: (props: { search?: SearchQueryParams | null }) => <b>{props.search === undefined ? "home" : `search ${props.search?.q ?? "null"}`}</b> }));
vi.mock("./pricing/pricing", () => ({ Pricing: (props: { route: string }) => <b>{props.route}</b> }));

beforeEach(() => {
  window.scrollTo = () => undefined;
});
afterEach(unmountAll);

const open = (url: string): string => {
  goToUrl(url);
  flush();
  const shown = document.querySelector("main b, main iframe");
  return shown instanceof HTMLIFrameElement ? shown.src : (shown?.textContent ?? "nothing");
};

it("shows the page of each URL, and none for a URL of another bundle", () => {
  goToUrl("/");
  mount(() => <HomeRouter />);
  expect(open("/")).toBe("home");
  expect(open("/home/search")).toBe("search ");
  expect(open("/home/search?q=aleph")).toBe("search aleph");
  expect(open("/home/pricing")).toBe("Individual");
  expect(open("/home/pricing/school")).toBe("Schools");
  expect(open("/home/help")).toBe("https://jewishinteractive.org/jigzi-help-center");
  expect(document.querySelector("main")?.textContent).toBe("headerfooter");
  // PB-Q-home-25
  expect(["basic", "pro", "school"].map((plan) => open(`/home/plan/${plan}`).split("/").at(-1))).toEqual(["home-2", "home-1", "home-3"]);
  expect(open("/kids")).toBe("nothing");
});

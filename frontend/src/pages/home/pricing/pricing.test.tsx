import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { HomePricingRoute } from "../../../contract/index";
import { byText, click, component, get, mount, unmountAll } from "../../../ui/overlay/testing";
import { Pricing } from "./pricing";
import { createPricingState } from "./state";

const mock = vi.hoisted(() => ({ crash: vi.fn(), toast: vi.fn() }));
vi.mock("../../../ui/toasts/toasts", async (original) => ({ ...(await original<object>()), error: mock.toast }));
vi.mock("../../../ui/page-header/page-header", () => ({ PageHeader: () => null }));
vi.mock("../../../ui/page-footer/page-footer", () => ({ PageFooter: () => null }));
vi.mock("../../../lib/crash", async (original) => ({ ...(await original<object>()), handleCrash: mock.crash }));

const FILE = {
  discount_percentage_pro: 20,
  discount_percentage_basic: 0,
  discount_percentage_school: 0,
  promo_code_pro: "SPRING",
  promo_code_basic: "",
  promo_code_school: "",
  bubble_title: "",
  bubble_message: "Hello",
  bubble_color: "",
};
let file: () => Promise<Response>;
const fetched = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  file = () => Promise.resolve(Response.json(FILE));
  vi.stubGlobal("fetch", (url: string) => {
    fetched(url);
    return file();
  });
  window.innerWidth = 1440;
});
afterEach(() => {
  unmountAll();
  // The choices outlive the page.
  const state = createPricingState("Individual");
  state.interval.set("annually");
  state.schoolLevel.set(1);
  window.history.replaceState(null, "", "/");
});

async function open(route: HomePricingRoute = "Individual"): Promise<void> {
  mount(() => <Pricing route={route} />);
  await new Promise((resolve) => setTimeout(resolve, 5));
  flush();
}
const textOf = (element: Element): string => (element.textContent ?? "").replace(/\s+/g, " ").trim();
const cellOf = (slot: string): string => textOf(get(`div:has(> [data-slot="${slot}"])`, HTMLElement));
const hrefOf = (slot: string): string | null => get(`[data-slot="${slot}"] a`, HTMLAnchorElement).getAttribute("href");

it("shows the prices of the file's discounts by the year and by the month", async () => {
  await open();
  expect(fetched.mock.calls[0]?.[0]).toMatch(/\/pricing\.json\?\d+$/);
  expect(cellOf("basic-action")).toBe("Basic$180.00Annually$15.00 / monthStart 7-day trial");
  expect(cellOf("pro-action")).toBe("Pro-20%$300.00$240.00Annually$20.00 / monthStart 7-day trial");
  expect(hrefOf("basic-action")).toBe("/user/subscribe-1/individual-basic-annually");
  expect(hrefOf("pro-action")).toBe("/user/subscribe-1/individual-pro-annually?promo=SPRING");
  expect(textOf(get('[data-slot="talk"]', HTMLElement))).toBe("Sign up now!Hello");
  const link = get('[data-slot="basic-action"] a', HTMLAnchorElement);
  click(get('[data-slot="toggle"]', HTMLElement));
  expect(component("PricingToggle").dataset["value"]).toBe("monthly");
  // The same link, which keeps its focus.
  expect(get('[data-slot="basic-action"] a', HTMLAnchorElement)).toBe(link);
  expect(cellOf("basic-action")).toBe("Basic$17.99MonthlyStart 7-day trial");
  expect(hrefOf("basic-action")).toBe("/user/subscribe-1/individual-basic-monthly");
});

it("shortens the buttons on a narrow window", async () => {
  await open();
  window.innerWidth = 1023;
  window.dispatchEvent(new Event("resize"));
  flush();
  expect(textOf(get('[data-slot="basic-action"]', HTMLElement))).toBe("Start trial");
});

it("a school pays by its number of teachers; both choices stay when the tabs change", async () => {
  await open("Schools");
  const price = (): string => textOf(get('[data-slot="price"]', HTMLElement));
  expect(price()).toBe("$1,500.00");
  expect([...document.querySelectorAll<HTMLInputElement>("input[type=radio]")].map((level) => level.checked)).toEqual([false, true, false, false, false]);
  click(get("label:last-of-type input", HTMLInputElement));
  expect(price()).toBe("$3,000.00");
  expect(get('[data-slot="indicator"]', HTMLElement).style.transform).toBe("translateX(400%)");
  click(byText("Monthly"));
  expect(price()).toBe("$300.00");
  expect(hrefOf("start-button")).toBe("/user/school-start/school-unlimited-monthly");
  const entries = window.history.length;
  click(byText("School"));
  expect(window.history.length).toBe(entries);
  click(byText("Individual"));
  expect(window.location.pathname).toBe("/home/pricing");
  expect(byText("Individual").dataset["active"]).toBe("");
  click(byText("School"));
  expect(window.location.pathname).toBe("/home/pricing/school");
  expect(price()).toBe("$300.00");
});

it.each([
  ["read", () => Promise.resolve(new Response("<html>", { status: 404 }))],
  ["loaded", () => Promise.reject(new TypeError("Failed to fetch"))],
])("a file that cannot be %s leaves the full prices and says so", async (_what, answer) => {
  file = answer;
  await open();
  expect(mock.crash).not.toHaveBeenCalled();
  expect(mock.toast).toHaveBeenCalledWith(expect.stringContaining("discounts could not be loaded"));
  expect(get('[data-slot="pro-action"]', HTMLElement).dataset["disabled"]).toBeUndefined();
  expect(hrefOf("pro-action")).toBe("/user/subscribe-1/individual-pro-annually");
});

it("a trial cannot be started before the promotion codes are there", async () => {
  file = () => new Promise(() => undefined);
  await open();
  expect(get('[data-slot="pro-action"]', HTMLElement).dataset["disabled"]).toBe("");
});

it("the table of the schools has one column and the questions stand below", async () => {
  await open("Schools");
  expect(document.querySelector('[data-slot="basic-action"]')).toBeNull();
  expect(() => byText("Recommended for")).toThrow();
  expect(component("PricingFaq").id).toBe("faq");
  expect(document.querySelectorAll("#faq details")).toHaveLength(7);
  expect([...document.querySelectorAll("#faq strong")].slice(0, 2).map((part) => part.textContent)).toEqual(["Account", "My current plan"]);
});

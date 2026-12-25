import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ColorSelect } from "./color-select";
import { createColorSelector } from "./state";

let dispose: (() => void) | undefined;
let requests: string[] = [];
beforeEach(() => {
  requests = [];
  vi.stubGlobal("fetch", async (input: Request | string, init: RequestInit = {}) => {
    const request = typeof input === "string" ? new Request(input, init) : input;
    requests.push(`${request.method} ${new URL(request.url).pathname}`);
    if (request.method === "DELETE") return new Response(null, { status: 204 });
    return new Response(JSON.stringify({ colors: [{ r: 1, g: 2, b: 3, a: 255 }] }), { status: request.method === "POST" ? 201 : 200 });
  });
});
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
});

async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 5));
  flush();
}
const sections = (): string[] => [...document.querySelectorAll("h4")].map((element) => element.textContent ?? "");

async function mount() {
  const onSelect = vi.fn();
  const state = createColorSelector(() => "Blank", null, "Fill color", onSelect);
  const container = document.createElement("div");
  document.body.appendChild(container);
  dispose = render(() => <ColorSelect state={state} />, container);
  await settle();
  return { state, onSelect };
}

it("shows the theme's, the general and the user's colours and selects one", async () => {
  const { onSelect } = await mount();
  expect(requests).toEqual(["GET /v1/user/me/color"]);
  expect(sections()).toEqual(["Theme colors", "General colors", "My colors"]);
  const items = [...document.querySelectorAll<HTMLElement>('[data-component="ColorSelectItem"]')];
  items.at(-1)?.click();
  flush();
  expect(onSelect).toHaveBeenCalledWith({ r: 1, g: 2, b: 3, a: 255 });
  expect(items.at(-1)?.hasAttribute("data-selected")).toBe(true);
});

it("selects a user colour, then deletes it by its place", async () => {
  const { onSelect } = await mount();
  onSelect.mockImplementation(() => requests.push("select"));
  const item = [...document.querySelectorAll<HTMLElement>('[data-component="ColorSelectItem"]')].at(-1);
  item?.firstElementChild?.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
  flush();
  expect(item?.hasAttribute("data-deleting")).toBe(true);
  item?.querySelector<HTMLElement>('[data-component="ButtonIcon"]')?.click();
  await settle();
  expect(requests.slice(1)).toEqual(["select", "DELETE /v1/user/me/color/0"]);
  expect(sections()).toEqual(["Theme colors", "General colors"]);
});

it("adds a colour and selects it", async () => {
  const { state } = await mount();
  const input = document.querySelector<HTMLInputElement>('input[type="color"]');
  if (input === null) throw new Error("no input");
  input.value = "#0a0b0c";
  input.dispatchEvent(new Event("change", { bubbles: true }));
  await settle();
  expect(requests).toContain("POST /v1/user/me/color");
  expect(state.value.get()).toEqual({ r: 10, g: 11, b: 12, a: 255 });
  expect(state.userColors.get()).toHaveLength(2);
});

it("hides the delete button when the focus leaves the colour", async () => {
  await mount();
  const item = [...document.querySelectorAll<HTMLElement>('[data-component="ColorSelectItem"]')].at(-1);
  item?.firstElementChild?.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
  item?.blur();
  flush();
  expect(item?.hasAttribute("data-deleting")).toBe(false);
});

it("a colour whose delete button shows adds no Tab stop: neither the colour nor the button is one", async () => {
  await mount();
  const item = [...document.querySelectorAll<HTMLElement>('[data-component="ColorSelectItem"]')].at(-1);
  if (item === undefined) throw new Error("no colour");
  expect(item.hasAttribute("tabindex")).toBe(false);
  item.firstElementChild?.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
  flush();
  expect(document.activeElement).toBe(item);
  expect(item.querySelector('[data-testid="colorSelect.delete"]')).not.toBeNull();
  expect([item, ...item.querySelectorAll<HTMLElement>("*")].filter((element) => element.tabIndex >= 0)).toEqual([]);
});

it("shows the other colours when the user's own cannot be loaded", async () => {
  vi.stubGlobal("fetch", async () => new Response(null, { status: 500 }));
  await mount();
  expect(sections()).toEqual(["Theme colors", "General colors"]);
});

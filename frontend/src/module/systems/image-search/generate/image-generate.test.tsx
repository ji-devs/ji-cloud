import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ImageSearch } from "../image-search";
import { createImageSearch, type ImageSearchOptions, type ImageSearchState } from "../state";
import type { ImageGenerateState } from "./state";

const uuid = (n: number): string => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const MADE = { id: uuid(1), options: ["https://e.com/1.png", "https://e.com/2.png"] };
const answers: Record<string, unknown> = {
  "/v1/metadata": { image_styles: [] },
  "/v1/user/me/profile": { affiliations: [] },
  "/v1/user/me/recent/image": { images: [] },
  "/v1/image": { images: [], pages: 0, total_image_count: 0 },
};

const page = vi.hoisted(() => ({ visible: true }));
vi.mock("../../../../lib/visibility", () => ({ isVisibilityKnown: () => true, isFeatureVisible: () => page.visible }));

let dispose: (() => void) | undefined;
let answerGenerate: (response: Response) => void;
let scrolled: number;

beforeEach(() => {
  scrolled = 0;
  vi.stubGlobal("fetch", async (request: Request) => {
    const { pathname } = new URL(request.url);
    if (request.method === "POST" && pathname.endsWith("/image-generation")) return new Promise<Response>((resolve) => (answerGenerate = resolve));
    return new Response(JSON.stringify(answers[pathname] ?? {}), { status: pathname in answers ? 200 : 501 });
  });
  vi.stubGlobal("IntersectionObserver", class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  });
  vi.stubGlobal("ResizeObserver", class {
    observe(): void {}
    disconnect(): void {}
  });
  Element.prototype.scrollIntoView = () => {
    scrolled += 1;
  };
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  dispose?.();
  dispose = undefined;
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

const settle = async (): Promise<void> => {
  for (let turn = 0; turn < 5; turn += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    flush();
  }
};
const all = (selector: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(selector)];
const one = (selector: string): HTMLElement => {
  const found = all(selector);
  if (found.length !== 1 || found[0] === undefined) throw new Error(`${found.length} of ${selector}`);
  return found[0];
};
const buttonOf = (text: string): HTMLButtonElement => {
  const found = [...document.querySelectorAll("button")].find((button) => (button.getAttribute("aria-label") ?? button.textContent.trim()) === text);
  if (found === undefined) throw new Error(`no button ${text}`);
  return found;
};
const click = (text: string): void => {
  buttonOf(text).click();
  flush();
};
const CARD = '[data-component="ImageGenerateCard"]';
const chips = (): string[] => all('[data-component="ImageGenerateChip"] button').map((chip) => `${chip.textContent}${chip.getAttribute("aria-pressed") === "true" ? "*" : ""}`);
const type = (text: string): void => {
  const prompt = document.querySelector("textarea");
  if (prompt === null) throw new Error("no description");
  prompt.value = text;
  prompt.dispatchEvent(new Event("input", { bubbles: true }));
  flush();
};

async function open(options: Partial<ImageSearchOptions> = {}): Promise<{ search: ImageSearchState; state: ImageGenerateState }> {
  const search = createImageSearch(options, { onSelect: vi.fn() });
  const container = document.body.appendChild(document.createElement("div"));
  dispose = render(() => <ImageSearch state={search} />, container);
  await settle();
  if (search.generate === null) throw new Error("no generate state");
  return { search, state: search.generate };
}
async function openForm(options: Partial<ImageSearchOptions> = {}): Promise<ImageGenerateState> {
  const { state } = await open(options);
  one(`${CARD} button`).click();
  flush();
  return state;
}

it("the card names the search, and opens the form in place of the picker, which stays as it is", async () => {
  const { search } = await open();
  expect(one(`${CARD} bdi`).textContent).toBe("Generate an image");
  search.query.set(" חתול ");
  flush();
  expect(one(`${CARD} bdi`).textContent).toBe("Generate “חתול”");
  const picker = one('[data-component="ImageSelect"]');
  one(CARD).click();
  flush();
  expect([picker.isConnected, picker.parentElement?.style.display]).toEqual([true, "none"]);
  expect(document.activeElement).toBe(one("textarea"));
  expect(document.querySelector("textarea")?.value).toBe("חתול");
  click("Back");
  expect([picker.parentElement?.style.display, all('[data-component="ImageGenerate"]').length]).toEqual(["", 0]);
});

it("offers an image its styles, shapes and a transparent background", async () => {
  const state = await openForm();
  expect(chips()).toEqual(["Cartoon*", "Illustration", "Photo", "Coloring page", "Clip art", "Square*", "Wide", "Tall"]);
  click("Photo");
  click("Tall");
  expect(chips()).toEqual(["Cartoon", "Illustration", "Photo*", "Coloring page", "Clip art", "Square", "Wide", "Tall*"]);
  const transparent = one('input[aria-label="Transparent background"]');
  expect(transparent instanceof HTMLInputElement && transparent.checked).toBe(true);
  transparent.click();
  expect(state.transparent.get()).toBe(false);
});

it("offers a background its own styles and no shape", async () => {
  await openForm({ kind: "Background" });
  expect(chips()).toEqual(["Cartoon*", "Illustration", "Photo", "Pattern", "Watercolor"]);
  expect(document.body.textContent).toContain("Background size · 16:9");
  expect(buttonOf("Generate 4 backgrounds").disabled).toBe(true);
});

it("has no card where an admin has hidden it", async () => {
  page.visible = false;
  await open();
  page.visible = true;
  expect(all(CARD)).toHaveLength(0);
  expect(all('[data-component="ImageSelect"]')).toHaveLength(1);
});

it("an overlay has neither the card nor the own pictures", async () => {
  const container = document.body.appendChild(document.createElement("div"));
  dispose = render(() => <ImageSearch state={createImageSearch({ kind: "Overlay" }, {})} />, container);
  await settle();
  expect(all(`${CARD}, input[value="own"]`)).toHaveLength(0);
  expect(all('[data-component="ImageSelect"]')).toHaveLength(1);
});

it("cannot start without a description, and says when it is as long as it can be", async () => {
  await openForm();
  type("  ");
  expect(buttonOf("Generate 4 images").disabled).toBe(true);
  type("a".repeat(1000));
  expect(buttonOf("Generate 4 images").disabled).toBe(false);
  expect(one('[role="alert"]').textContent).toBe("That's the longest a description can be: 1,000 characters.");
  expect(scrolled).toBe(1);
  type("a cat");
  expect(all('[role="alert"]')).toHaveLength(0);
});

it("shows four places while it draws, then the pictures, of which one is picked", async () => {
  const state = await openForm();
  type(" a cat ");
  click("Generate 4 images");
  expect(one("bdi:not([class])").textContent).toBe("a cat");
  expect(one('[role="status"]').textContent).toContain("Drawing 4 images.");
  expect([all('[data-component="ImageGenerateOption"]').length, all('[data-component="ImageGenerateOption"] img').length]).toEqual([4, 0]);
  await settle();
  answerGenerate(new Response(JSON.stringify(MADE)));
  await settle();
  expect(one("bdi:not([class])").textContent).toBe("“a cat” · Cartoon · Square");
  expect(one('[role="status"]').textContent).toBe("Pick one to use");
  expect(all('[data-component="ImageGenerateOption"] img').map((image) => image.getAttribute("src"))).toEqual(MADE.options);
  expect(buttonOf("Option 1").getAttribute("aria-pressed")).toBe("true");
  click("Option 2");
  expect(state.picked.get()).toBe(1);
  state.saving.set(true);
  flush();
  click("Option 1");
  expect(state.picked.get()).toBe(1);
  expect(["Saving…", "Try again", "Edit"].map((text) => buttonOf(text).disabled)).toEqual([true, true, true]);
});

it("Edit goes back to the same description, and Cancel too", async () => {
  await openForm();
  type("a cat");
  const prompt = one("textarea");
  click("Generate 4 images");
  click("Cancel");
  expect([document.querySelector("textarea"), document.querySelector("textarea")?.value]).toEqual([prompt, "a cat"]);
  click("Generate 4 images");
  await settle();
  answerGenerate(new Response(JSON.stringify(MADE)));
  await settle();
  click("Edit");
  expect(document.querySelector("textarea")).toBe(prompt);
  click("Back");
  expect(buttonOf("Use this image").disabled).toBe(false);
});

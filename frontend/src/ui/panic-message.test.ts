import { afterEach, describe, expect, it, vi } from "vitest";
import { PANIC_MESSAGE_HTML } from "../lib/crash";
import {
  buildPanicMessage,
  definePanicMessage,
  panicImageUrl,
  PANIC_MESSAGE_STYLE,
  PANIC_MESSAGE_TAG,
  STR_HEADER,
  STR_HEADER_OOPS,
  STR_RELOAD,
} from "./panic-message";

afterEach(() => {
  document.body.innerHTML = "";
});

/** A detached host with an open shadow root, filled by buildPanicMessage. */
function built(imageUrl: string, reload: () => void = () => undefined): ShadowRoot {
  const host = document.createElement("div");
  const root = host.attachShadow({ mode: "open" });
  buildPanicMessage(root, imageUrl, reload);
  return root;
}

/** The rules of a style sheet text as [selector, [property, value][]] in source order, duplicates kept. */
function rules(css: string): [string, [string, string][]][] {
  const out: [string, [string, string][]][] = [];
  for (const match of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    const selector = (match[1] ?? "").trim();
    const declarations = (match[2] ?? "")
      .split(";")
      .map((d) => d.trim())
      .filter((d) => d !== "")
      .map((d): [string, string] => {
        const colon = d.indexOf(":");
        return [d.slice(0, colon).trim(), d.slice(colon + 1).trim()];
      });
    out.push([selector, declarations]);
  }
  return out;
}

describe("<panic-message>", () => {
  it("upgrades from the crash's innerHTML and keeps the body markup exact", () => {
    definePanicMessage();
    definePanicMessage();
    document.body.innerHTML = PANIC_MESSAGE_HTML;
    // External contract: the screenshot service and the crash cases read exactly this.
    expect(document.body.innerHTML).toBe("<panic-message></panic-message>");
    const root = document.querySelector(PANIC_MESSAGE_TAG)?.shadowRoot;
    expect(root?.querySelector("img")?.getAttribute("src")).toBe(panicImageUrl());
  });

  it("renders the heading, the picture and the reload button-rect as the Lit element did", () => {
    const root = built("https://media.jigzi.org/ui/core/panic/disconnected.webp");
    const main = root.querySelector(".main");
    expect(main?.parentNode).toBe(root);
    expect(Array.from(main?.children ?? [], (el) => `${el.tagName.toLowerCase()}.${el.className}`)).toEqual([
      "h1.",
      "span.img-ui",
      "span.button-rect",
    ]);
    expect(root.querySelector("h1")?.textContent).toBe(`${STR_HEADER_OOPS} ${STR_HEADER}`);
    expect(root.querySelector("h1 > span.oops")?.textContent).toBe(STR_HEADER_OOPS);
    const img = root.querySelector(".img-ui > img");
    expect(img?.getAttribute("src")).toBe("https://media.jigzi.org/ui/core/panic/disconnected.webp");
    expect(img instanceof HTMLImageElement && img.draggable).toBe(true);
    const inner = root.querySelector(".button-rect > button.inner");
    expect(inner?.getAttribute("type")).toBe("button");
    expect(inner?.textContent).toBe(STR_RELOAD);
    expect(root.querySelector("style")?.textContent).toBe(PANIC_MESSAGE_STYLE);
  });

  it("reloads once per click on the button-rect host or its inner button, not elsewhere", () => {
    const reload = vi.fn();
    const root = built("https://media.jigzi.org/x.webp", reload);
    const inner = root.querySelector(".button-rect > button.inner");
    if (!(inner instanceof HTMLButtonElement)) throw new Error("no inner button");
    inner.click();
    expect(reload).toHaveBeenCalledTimes(1);
    root.querySelector(".button-rect")?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(reload).toHaveBeenCalledTimes(2);
    root.querySelector(".main")?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it("asks for CORS only for a picture on another origin", () => {
    const cross = built("https://media.jigzi.org/ui/a.webp").querySelector("img");
    expect(cross?.getAttribute("crossorigin")).toBe("anonymous");
    const same = built(`${location.origin}/ui/a.webp`).querySelector("img");
    expect(same?.hasAttribute("crossorigin")).toBe(false);
  });

  it("resolves the picture under the media host's /ui, as mediaUi did", () => {
    expect(panicImageUrl("https://media.jigzi.org")).toBe("https://media.jigzi.org/ui/core/panic/disconnected.webp");
  });

  it("carries the old rule set: panic-message.ts:12-40, img-ui ui.ts:10-18, button-rect red/filled/regular", () => {
    expect(rules(PANIC_MESSAGE_STYLE)).toEqual([
      [
        ":host",
        [
          ["position", "fixed"],
          ["height", "100dvh"],
          ["width", "100vw"],
          ["background-color", "#00000040"],
          ["display", "grid"],
          ["place-content", "center"],
        ],
      ],
      [
        ".main",
        [
          ["background-color", "red"],
          ["display", "grid"],
          ["justify-content", "center"],
          ["row-gap", "64px"],
          ["background-color", "#ffffff"],
          ["border-radius", "16px"],
          ["box-shadow", "rgb(0 0 0 / 25%) 0px 3px 16px 0px"],
          ["padding", "64px"],
          ["justify-items", "center"],
        ],
      ],
      [
        "h1",
        [
          ["font-weight", "500"],
          ["font-size", "32px"],
          ["color", "var(--dark-blue-5)"],
        ],
      ],
      ["h1 .oops", [["font-weight", "700"]]],
      [
        ".img-ui img",
        [
          ["display", "inherit"],
          ["width", "inherit"],
          ["height", "inherit"],
          ["max-width", "inherit"],
          ["max-height", "inherit"],
          ["object-fit", "inherit"],
          ["object-position", "inherit"],
        ],
      ],
      [
        ".button-rect",
        [
          ["cursor", "pointer"],
          ["display", "inline-grid"],
          ["place-content", "center"],
          ["--color", "var(--main-red)"],
          ["background-color", "var(--color)"],
          ["color", "#ffffff"],
          ["font-size", "14px"],
          ["border-radius", "16px"],
        ],
      ],
      [".button-rect:hover", [["--color", "var(--dark-red-1)"]]],
      [
        ".button-rect .inner",
        [
          ["all", "unset"],
          ["user-select", "none"],
          ["color", "inherit"],
          ["display", "flex"],
          ["align-items", "center"],
          ["column-gap", "5px"],
          ["font-weight", "600"],
          ["height", "32px"],
          ["padding-inline", "16px"],
        ],
      ],
      [
        ".button-rect .inner:focus-visible",
        [
          ["outline", "solid 2px var(--dark-blue-3)"],
          ["outline-offset", "2px"],
          ["border-radius", "20px"],
        ],
      ],
    ]);
  });
});

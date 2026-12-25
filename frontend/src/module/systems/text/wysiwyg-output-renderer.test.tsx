// The shown text: ./wysiwyg-output-renderer.tsx against what the shipped element rendered
// (contract/wire/fixtures/wysiwyg.json).
import { flush } from "solid-js";
import { afterEach, expect, test, vi } from "vitest";
import { golden } from "./testing";
import { extractWysiwygText, type ThemeId } from "../../../contract/index";
import { createMutable } from "../../../lib/mutable";
import { textValueFromStr } from "../../../lib/module-body/design";
import { wysiwygThemeVars } from "../../../lib/themes";
import { component, mount, unmountAll } from "../../../ui/overlay/testing";
import { WysiwygOutputRenderer, type WysiwygOutputRendererHandle } from "./wysiwyg-output-renderer";

afterEach(unmountAll);

function show(stored: string, theme: ThemeId = "Blank") {
  const value = createMutable(stored);
  const handles: WysiwygOutputRendererHandle[] = [];
  mount(() => <WysiwygOutputRenderer valueAsString={value.signal()} themeId={theme} handle={(api) => handles.push(api)} />);
  const [handle] = handles;
  if (handle === undefined) throw new Error("no handle");
  return { element: component("WysiwygOutputRenderer"), handle, value };
}

/** Classes are this build's, an empty style attribute is lit's, and the box colour is a style of the host here. */
function normalize(html: string): { html: string; boxColor: string } {
  const box = document.createElement("div");
  box.innerHTML = html;
  const boxColor = /background-color: ([^;]+);/.exec(box.querySelector("style")?.textContent ?? "")?.[1] ?? "";
  box.querySelector("style")?.remove();
  for (const element of box.querySelectorAll<HTMLElement>("*")) {
    element.removeAttribute("class");
    if (element.getAttribute("style") === "") element.removeAttribute("style");
    // jsdom writes a font list its own way once it is parsed.
    else if (element.style.length > 0) element.setAttribute("style", element.style.cssText);
  }
  // Attribute order is of no effect: rebuild each tag with sorted attributes.
  for (const element of box.querySelectorAll<HTMLElement>("*")) {
    const attributes = [...element.attributes].map(({ name, value }) => [name, value] as const).sort(([a], [b]) => (a < b ? -1 : 1));
    for (const [name] of attributes) element.removeAttribute(name);
    for (const [name, value] of attributes) element.setAttribute(name, value);
  }
  return { html: box.innerHTML, boxColor };
}

test.each(golden.editor.map((entry) => [entry.name, entry] as const))("renders what the shipped element rendered: %s", (_name, entry) => {
  const { element, handle } = show(entry.value);
  const old = normalize(entry.renderer.html);
  expect(normalize(element.innerHTML).html).toBe(old.html);
  const expected = document.createElement("div");
  expected.style.backgroundColor = old.boxColor;
  expect(element.style.backgroundColor).toBe(expected.style.backgroundColor);
  expect(handle.getTextValue()).toBe(entry.renderer.textValue);
});

test.each(["H1", "H2", "P1", "P2"].flatMap((type) => ["Left", "Center", "Right", undefined].flatMap((align) => ["Shalom", "שָׁלוֹם", "Shalom שָׁלוֹם"].map((text) => [type, align, text] as const))))(
  "%s, aligned %s: %s",
  (type, align, text) => {
    const { element } = show(JSON.stringify({ version: "0.1.0", content: [{ align, children: [{ text, element: type }] }] }));
    const paragraph = element.querySelector("p");
    expect(paragraph?.getAttribute("dir")).toBe("auto");
    expect(paragraph?.style.textAlign).toBe(align === undefined || align === "Left" ? "" : align.toLowerCase());
    expect(paragraph?.querySelector("span")?.getAttribute("type")).toBe(type);
    expect(paragraph?.textContent).toBe(text);
  },
);

test("nothing stored is an empty line without an element type", () => {
  const { element, handle } = show("");
  expect(handle.getTextValue()).toBe("");
  expect(element.textContent).toBe("");
  expect(element.querySelector("span[type]")).toBeNull();
});

test("a written text replaces the last run with letters, until the next stored value (PB-Q-text-15)", () => {
  const { element, handle, value } = show(
    JSON.stringify({ version: "0.1.0", content: [{ children: [{ text: "a", element: "H1" }] }, { align: "Right", children: [{ text: "b", italic: true }, { text: "" }] }] }),
  );
  handle.setTextValue("new");
  expect(handle.getTextValue()).toBe("new");
  flush();
  expect(element.querySelectorAll("p")).toHaveLength(1);
  expect(element.querySelector("p")?.style.textAlign).toBe("right");
  expect(element.querySelector("span")?.style.fontStyle).toBe("italic");
  expect(element.textContent).toBe("new");
  handle.setTextValue("");
  handle.setTextValue("lost");
  flush();
  expect(handle.getTextValue()).toBe("");
  value.set(JSON.stringify({ version: "0.1.0", content: [{ children: [{ text: "again" }] }] }));
  flush();
  expect(element.textContent).toBe("again");
  expect(handle.getTextValue()).toBe("again");
});

test.each(golden.readers.map((entry) => [entry.name, entry] as const))("reads the letters of odd data as the shipped element did: %s", (_name, entry) => {
  const errors = vi.spyOn(console, "error").mockImplementation(() => {});
  const onError = (event: ErrorEvent): void => event.preventDefault();
  window.addEventListener("error", onError);
  try {
    let handle: WysiwygOutputRendererHandle | undefined;
    try {
      handle = show(entry.value).handle;
    } catch {
      // The render itself refuses the value.
    }
    // The old element kept its letters readable after a render that failed; here the render's failure is the crash.
    if (entry.name === "children-string") expect(handle).toBeUndefined();
    else if ("textValue" in entry.renderer) expect(handle?.getTextValue()).toBe(entry.renderer.textValue);
    else if (handle !== undefined) expect(() => handle?.getTextValue()).toThrow();
  } finally {
    window.removeEventListener("error", onError);
    errors.mockRestore();
    Reflect.set(window, "__jiCrashBackstopCount", 0);
  }
});

test("the theme's variables are on the element, for every theme", () => {
  for (const theme of ["Blank", "Chalkboard", "PurimSweets"] as const) {
    const { element } = show("", theme);
    for (const [name, text] of wysiwygThemeVars(theme)) expect(element.style.getPropertyValue(name), `${theme} ${name}`).toBe(text);
    unmountAll();
  }
});

test("a run without a text shows nothing, an empty one a <br>", () => {
  const { element } = show('{"version":"0.1.0","content":[{"children":[{"element":"H1"},{"text":null},{"text":""}]}]}');
  expect([...element.querySelectorAll("p > span")].map((run) => run.innerHTML)).toEqual(["", "", "<br>"]);
});

test("a written text also replaces a number", () => {
  const { element, handle } = show('{"version":"0.1.0","content":[{"children":[{"text":5,"italic":true}]}]}');
  handle.setTextValue("new");
  flush();
  expect(handle.getTextValue()).toBe("new");
  expect(element.textContent).toBe("new");
  expect(element.querySelector("span")?.style.fontStyle).toBe("italic");
});

test("MC-text-037 textValue: get joins every leaf without a separator ('abcdef'); set keeps the LAST leaf with text and its marks; set '' then set 'Y' changes nothing", () => {
  const stored = JSON.stringify({ version: "0.1.0", content: [{ children: [{ text: "ab" }] }, { children: [{ text: "cd" }, { text: "ef", underline: true }] }] });
  const { element, handle } = show(stored);
  expect(handle.getTextValue()).toBe("abcdef");
  // The classroom's reader puts a space between paragraphs, this one nothing (PB-Q-text-16).
  expect(extractWysiwygText(stored)).toBe("ab cdef");
  handle.setTextValue("X");
  flush();
  expect(element.querySelectorAll("p > span")).toHaveLength(1);
  expect(element.querySelector("span")?.style.textDecoration).toBe("underline");
  expect(element.textContent).toBe("X");
  handle.setTextValue("");
  handle.setTextValue("Y");
  flush();
  expect(handle.getTextValue()).toBe("");
  expect(element.textContent).toBe("");
});

// extract-text.ts:5-13, which the classroom's Drag & Drop answers show (classroom .../modules/drag_drop.rs:32).
test("MC-text-047 the classroom's plain text of a stored text: paragraphs with a space between them, runs without", () => {
  const paragraph = (...texts: unknown[]): object => ({ children: texts.map((text) => ({ text, element: "H1" })) });
  const plain = (...content: object[]): string => extractWysiwygText(JSON.stringify({ version: "0.1.0", content }));
  expect(plain(paragraph("a"), paragraph("b"))).toBe("a b");
  expect(plain(paragraph("a", "b"), paragraph("c"))).toBe("ab c");
  expect(plain(paragraph("a"), paragraph(""), paragraph("b")), "an empty paragraph keeps its space").toBe("a  b");
  expect(plain(paragraph("a", null), paragraph("b"))).toBe("a b");
  // JSON.parse without a guard: the classroom only asks for texts that hold something.
  expect(() => extractWysiwygText("")).toThrow();
});

// design.rs:118-124: a format string around the text. No caller passes a quote; one that did would store broken JSON.
test("MC-text-048 the value made of a plain text is not escaped, and the renderer refuses the broken one (PB-Q-text-23)", () => {
  expect(textValueFromStr("hi")).toBe('{"version":"0.1.0","content":[{"children":[{"text":"hi","element":"H1"}]}]}');
  expect(show(textValueFromStr("hi")).handle.getTextValue()).toBe("hi");
  unmountAll();
  const broken = textValueFromStr('say "hi"');
  expect(broken).toBe('{"version":"0.1.0","content":[{"children":[{"text":"say "hi"","element":"H1"}]}]}');
  expect(() => JSON.parse(broken) as unknown).toThrow(SyntaxError);
  const errors = vi.spyOn(console, "error").mockImplementation(() => {});
  const onError = (event: ErrorEvent): void => event.preventDefault();
  window.addEventListener("error", onError);
  try {
    expect(() => show(broken).handle.getTextValue()).toThrow();
    expect(document.body.textContent).not.toContain("say");
  } finally {
    window.removeEventListener("error", onError);
    errors.mockRestore();
    Reflect.set(window, "__jiCrashBackstopCount", 0);
  }
});

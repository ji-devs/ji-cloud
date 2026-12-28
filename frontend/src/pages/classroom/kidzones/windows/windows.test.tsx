import { flush } from "solid-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ClassCreation } from "../../../../contract/index";
import { stubNearness } from "../../../../ui/kidzone/testing";
import { click, get, mount, stubBrowser, unmountAll } from "../../../../ui/overlay/testing";
import { KidZones } from "../kidzones";
import { button, CLASS_ID, DAN, endpointsOf, JIG_ID, makeClass, makeCreation, makeGiven, makeJig, NOA, press, Refused, settle, textOf, type, type FakeApi } from "../testing";

const fake = vi.hoisted((): FakeApi => ({ calls: [], answers: {} }));
const mock = vi.hoisted(() => ({ confirm: vi.fn(), close: vi.fn(), writeText: vi.fn(() => Promise.resolve(true)), noMicrophone: false, hidden: new Array<string>() }));
vi.mock("../../../../lib/visibility", () => ({ isModuleVisible: (kind: string) => !mock.hidden.includes(kind), isFeatureVisible: (feature: string) => !mock.hidden.includes(feature) }));
vi.mock("../../../../lib/async-loader", async () => (await import("../testing")).loaderOf(fake));
vi.mock("../../../../lib/clipboard", () => ({ writeText: mock.writeText }));
vi.mock("../../../../ui/confirm/confirm", () => ({ confirm: mock.confirm }));
vi.mock("../../../../lib/paywall", () => ({ canCreateClasses: () => true }));
vi.mock("../../../../ui/player-popup/player-popup", () => ({ PlayerPopup: () => <i data-component="PlayerPopup" /> }));
vi.mock("../../../../module/systems/audio-input/recorder", () => ({
  createAudioRecorder: () => ({
    start: () => (mock.noMicrophone ? Promise.reject(new Error("no")) : Promise.resolve()),
    stop: () => Promise.reject(new Error("nothing")),
    close: mock.close,
  }),
}));

const dialog = (): HTMLDialogElement => get("dialog", HTMLDialogElement);
const title = (): string => textOf("dialog h2");
const nameField = (): HTMLInputElement => get("#class-name", HTMLInputElement);
const namesField = (): HTMLTextAreaElement => get("#student-names", HTMLTextAreaElement);
const error = (): string => textOf('dialog [role="alert"]');
/** The name field and its keyboard are left for something else. */
function leave(field: HTMLElement): void {
  field.dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: null }));
  flush();
}
function pressKey(name: string): void {
  const key = [...document.querySelectorAll<HTMLElement>('dialog [data-component="HebrewKeyboard"] button')].find(({ textContent }) => textContent.trim().startsWith(name));
  if (key === undefined) throw new Error(`no key ${name}`);
  click(key);
}
const toast = (): string => textOf('dialog > [role="status"]');
const checked = (): string[] =>
  [...document.querySelectorAll<HTMLInputElement>("dialog input[type=checkbox]")].filter((input) => input.checked).map((input) => input.parentElement?.textContent ?? "");
function change(input: HTMLInputElement, value: string): void {
  type(input, value);
  input.dispatchEvent(new Event("change", { bubbles: true }));
  flush();
}
/** What the browser does before it sends change. */
function flip(label: string): void {
  const input = [...document.querySelectorAll("dialog label")].find((element) => element.textContent === label)?.querySelector("input");
  if (!input) throw new Error(`no switch ${label}`);
  input.click();
  flush();
}
async function submit(): Promise<void> {
  const event = new Event("submit", { bubbles: true, cancelable: true });
  get("dialog form", HTMLFormElement).dispatchEvent(event);
  expect(event.defaultPrevented).toBe(true);
  await settle();
}
async function show(page: "List" | "Class"): Promise<void> {
  mount(() => <KidZones page={page === "Class" ? { classId: CLASS_ID } : page} />);
  await settle();
  fake.calls.length = 0;
}

beforeEach(() => {
  mock.hidden = [];
  vi.clearAllMocks();
  stubBrowser();
  stubNearness();
  URL.createObjectURL = () => "blob:picture";
  mock.confirm.mockResolvedValue(true);
  mock.noMicrophone = false;
  fake.answers = {
    "class.List": { classes: [] },
    "class.Get": makeClass(),
    "class.ListGiven": { jigs: [makeGiven()] },
    "class.ListCreations": { creations: [makeCreation()] },
    "class.Update": null,
  };
});
afterEach(unmountAll);

it("the introduction turns in both directions, and Escape closes it", async () => {
  await show("List");
  expect([title(), dialog().open]).toEqual(["Welcome to KidZone", true]);
  const slide = (): string => textOf("dialog small");
  /** All are there, so that the window keeps its height; one is seen. */
  const heading = (): string[] => [...document.querySelectorAll<HTMLElement>("dialog h3")].filter(({ parentElement }) => parentElement?.style.visibility !== "hidden").map(({ textContent }) => textContent);
  expect(document.querySelectorAll("dialog h3")).toHaveLength(3);
  expect([slide(), ...heading()]).toEqual(["1 of 3", "Learning Through Creation"]);
  click(button("Previous"));
  expect([slide(), ...heading()]).toEqual(["3 of 3", "See, play and give feedback"]);
  click(button("Next"));
  click(button("Next"));
  expect(slide()).toBe("2 of 3");
  const sample = get("dialog iframe", HTMLIFrameElement).getAttribute("srcdoc");
  expect(sample).toContain("Noa Barzilay");
  expect(sample).not.toContain("Copy link");
  const cancel = new Event("cancel", { cancelable: true });
  dialog().dispatchEvent(cancel);
  flush();
  expect(cancel.defaultPrevented).toBe(true);
  expect(document.querySelector("dialog")).toBeNull();
  expect(textOf("p")).toBe("No KidZones yet. Press New KidZone to create your first class.");
});

it("has no switch for a hidden activity, which stays as the age set it, and none where students make nothing", async () => {
  mock.hidden = ["Tracing"];
  await show("List");
  await press("Create new KidZone");
  type(nameField(), "Class Alef");
  click(button("Up to 6"));
  expect(checked()).toEqual(["Matching", "Memory Game", "Talking Poster", "Listen & Learn"]);
  flip("Matching");
  type(namesField(), "Noa Example");
  await submit();
  expect(fake.calls[0]?.[2]).toMatchObject({ modules: ["Memory", "Poster", "TappingBoard", "Tracing"] });
  mock.hidden = ["kidsCreate"];
  unmountAll();
  await show("List");
  await press("Create new KidZone");
  click(button("Up to 6"));
  expect(checked()).toEqual([]);
  expect(dialog().textContent).not.toContain("What can they create?");
});

it("makes a KidZone: the age sets the activities, and the live window follows", async () => {
  await show("List");
  await press("Create new KidZone");
  expect(title()).toBe("Create a new KidZone");
  await submit();
  expect(error()).toBe("Give your KidZone a name.");
  type(nameField(), "Class Alef");
  expect(checked()).toEqual([]);
  expect(textOf("fieldset p")).toBe("Not sure, or a mixed class? Choose the youngest age.");
  click(button("7 to 9"));
  click(button("Up to 6"));
  expect(button("Up to 6").getAttribute("aria-pressed")).toBe("true");
  expect(checked()).toEqual(["Matching", "Memory Game", "Talking Poster", "Listen & Learn", "Tracing"]);
  flip("Tracing");
  flip("Flashcards");
  expect(checked()).toEqual(["Flashcards", "Matching", "Memory Game", "Talking Poster", "Listen & Learn"]);
  type(namesField(), "Noa Example\nDan Sample");
  expect(textOf('form [role="status"]')).toBe("2 students");
  let answer: ((value: unknown) => void) | undefined;
  fake.answers["class.Create"] = () => new Promise((resolve) => (answer = resolve));
  await submit();
  expect(button("Saving…").disabled).toBe(true);
  answer?.(makeClass());
  await settle();
  expect(fake.calls[0]).toEqual([
    "class.Create",
    {},
    { name: "Class Alef", ageRange: "upToSix", modules: ["Flashcards", "Matching", "Memory", "Poster", "TappingBoard"], students: ["Noa Example", "Dan Sample"] },
  ]);
  expect(title()).toBe("Your new KidZone is live");
  expect([...document.querySelectorAll("dialog dd")].map((value) => value.textContent)).toEqual(["Class Alef", "2", "Up to 6"]);
  expect(document.querySelector('dialog [role="img"] svg')).not.toBeNull();
  await press("Print student cards");
  expect(title()).toBe("Student cards");
});

it("types a name with the Hebrew keys, and saves it when both are left", async () => {
  await show("Class");
  await press("Manage KidZone");
  click(get('dialog [data-component="HebrewInputsAction"][data-kind="keyboard"]', HTMLElement));
  nameField().focus();
  nameField().setSelectionRange(10, 10);
  pressKey("Alef");
  const key = get('dialog [data-component="HebrewKeyboard"] button', HTMLElement);
  nameField().dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: key }));
  await settle();
  expect(nameField().value).toBe("Class Alefא");
  expect(fake.calls).toEqual([]);
  leave(nameField());
  await settle();
  expect(fake.calls[0]).toEqual(["class.Update", { class_id: CLASS_ID }, { name: "Class Alefא", ageRange: null, modules: null }]);
});

describe("Manage", () => {
  beforeEach(async () => {
    await show("Class");
    await press("Manage KidZone");
  });

  it("saves the name when the field is left, and keeps the field", async () => {
    const before = nameField();
    fake.answers["class.Get"] = makeClass({ name: "Class Bet", students: [] });
    leave(before);
    expect(fake.calls).toEqual([]);
    type(before, "Class Bet");
    leave(before);
    await settle();
    expect(fake.calls[0]).toEqual(["class.Update", { class_id: CLASS_ID }, { name: "Class Bet", ageRange: null, modules: null }]);
    expect(nameField()).toBe(before);
    expect([nameField().value, toast(), textOf("h1")]).toEqual(["Class Bet", "Saved.", "Class Bet"]);
    expect(button("Print student cards").disabled).toBe(true);
    // Both, while a window is open.
    expect([...document.querySelectorAll('[role="status"]')].filter((element) => element.textContent === "Saved.")).toHaveLength(2);
  });

  it("saves the name on Enter", async () => {
    type(nameField(), "Class Bet");
    nameField().dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    await settle();
    expect(fake.calls[0]?.[2]).toEqual({ name: "Class Bet", ageRange: null, modules: null });
  });

  it("sends half an emoji as U+FFFD, in each box that is saved", async () => {
    const half = "x\ud83d";
    type(nameField(), half);
    leave(nameField());
    await settle();
    expect(fake.calls[0]?.[2]).toEqual({ name: "x\ufffd", ageRange: null, modules: null });
    fake.answers["class.UpdateStudent"] = null;
    change(get('dialog [aria-label="Student name"]', HTMLInputElement), half);
    await settle();
    expect(fake.calls.filter(([name]) => name === "class.UpdateStudent").map((call) => call[2])).toEqual([{ name: "x\ufffd" }]);
    // This box is bound to what was read, so it shows the replacement too
    // (frontend/apps/crates/entry/classroom/src/kidzones/dialogs.rs:493).
    type(namesField(), half);
    expect(namesField().value).toBe("x\ufffd");
    fake.answers["class.AddStudents"] = makeClass();
    await submit();
    expect(fake.calls.find(([name]) => name === "class.AddStudents")?.[2]).toEqual({ names: ["x\ufffd"] });
  });

  it("keeps a name that is being typed, its focus and its field while another change is saved", async () => {
    const field = get('dialog [aria-label="Student name"]', HTMLInputElement);
    fake.answers["class.Get"] = makeClass({ ageRange: "sevenToNine", students: [NOA, { ...DAN, name: "Dan New" }] });
    click(button("7 to 9"));
    field.focus();
    type(field, "Noa Exa");
    await settle();
    expect(endpointsOf(fake)).toEqual(["class.Update", "class.Get", "class.Get", "class.ListGiven", "class.ListCreations"]);
    expect(button("7 to 9").getAttribute("aria-pressed")).toBe("true");
    expect([document.activeElement === field, field.value]).toEqual([true, "Noa Exa"]);
    expect([...document.querySelectorAll<HTMLInputElement>('dialog [aria-label="Student name"]')].map(({ value }) => value)).toEqual(["Noa Exa", "Dan New"]);
  });

  it("puts back an empty name, and the last activity", async () => {
    type(nameField(), " ");
    leave(nameField());
    expect([nameField().value, toast()]).toEqual(["Class Alef", "A KidZone needs a name."]);
    const student = get('dialog [aria-label="Student name"]', HTMLInputElement);
    change(student, "");
    expect(get('dialog [aria-label="Student name"]', HTMLInputElement).value).toBe("Noa Example");
    fake.answers["class.Get"] = makeClass({ modules: ["Memory"] });
    flip("Matching");
    await settle();
    expect(fake.calls[0]?.[2]).toEqual({ name: null, ageRange: null, modules: ["Memory"] });
    fake.calls.length = 0;
    flip("Memory Game");
    expect(checked()).toEqual(["Memory Game"]);
    expect(toast()).toBe("Leave at least one activity on.");
    expect(fake.calls).toEqual([]);
  });

  it("adds students, and compares with all who are there by then", async () => {
    const note = (): string => textOf('form [role="status"]');
    type(namesField(), "noa example");
    expect(note()).toBe("Two students are called noa example. Add something to tell them apart.");
    type(namesField(), "Gil Demo");
    fake.answers["class.AddStudents"] = makeClass({ students: [NOA, DAN, { ...DAN, id: JIG_ID, name: "Gil Demo" }] });
    await submit();
    expect(namesField().value).toBe("");
    type(namesField(), "Gil Demo");
    expect(note()).toBe("Two students are called Gil Demo. Add something to tell them apart.");
  });
});

it("prints the frame once it is loaded, or says that it did not", async () => {
  // jsdom knows no srcdoc: it loads an empty document at once.
  const stop = (event: Event): void => event.stopImmediatePropagation();
  document.addEventListener("load", stop, true);
  await show("Class");
  click(button("Print the student cards"));
  expect(textOf("dialog p")).toBe("2 cards on 1 A4 page, 5 to a page. Print them, then cut along the dashed lines.");
  expect(button("Print", dialog()).disabled).toBe(true);
  const frame = get("dialog iframe", HTMLIFrameElement);
  document.removeEventListener("load", stop, true);
  frame.dispatchEvent(new Event("load"));
  flush();
  expect(button("Print", dialog()).disabled).toBe(false);
  const target = { focus: vi.fn(), print: vi.fn() };
  Object.defineProperty(frame, "contentWindow", { value: target });
  await press("Print", dialog());
  expect([target.focus.mock.calls.length, target.print.mock.calls.length, toast()]).toEqual([1, 1, ""]);
  target.print.mockImplementation(() => {
    throw new Error("no");
  });
  await press("Print", dialog());
  expect(toast()).toBe("Printing didn’t start. Try again in another browser.");
});

it("prints the card of one student", async () => {
  await show("Class");
  await press("Manage KidZone");
  await press("Print the card for Noa Example");
  expect([title(), textOf("dialog p")]).toEqual(["Student cards", "1 card on an A4 page. Print it, then cut along the dashed line."]);
  const cards = get("dialog iframe", HTMLIFrameElement).getAttribute("srcdoc") ?? "";
  expect([cards.match(/<article>/g)?.length, cards.includes("Noa Example"), cards.includes("Dan Sample")]).toEqual([1, true, false]);
});

it("copies a student's link from the preview, and says whose it is without showing it", async () => {
  await show("Class");
  await press("Print the student cards");
  const frame = get("dialog iframe", HTMLIFrameElement);
  const preview = new DOMParser().parseFromString(frame.getAttribute("srcdoc") ?? "", "text/html");
  Object.defineProperty(frame, "contentDocument", { value: preview });
  frame.dispatchEvent(new Event("load"));
  flush();
  preview.querySelector<HTMLElement>("h2")?.click();
  expect(mock.writeText).not.toHaveBeenCalled();
  preview.querySelector<HTMLElement>('button[aria-label="Copy link for Dan Sample"]')?.click();
  flush();
  expect(mock.writeText.mock.calls).toEqual([[`${window.location.origin}/kids#card=${DAN.cardToken}`]]);
  await settle();
  expect(toast()).toBe("Link for Dan Sample copied.");
});

it("finds a JIG and gives it", async () => {
  const other = JIG_ID.replace(/1$/, "2");
  fake.answers["class.ListGiven"] = { jigs: [] };
  fake.answers["jig.Browse"] = { jigs: [makeJig(JIG_ID, "Colors", "Avi Author"), makeJig(other, "Shapes")], pages: 1, totalJigCount: 2 };
  fake.answers["jig.Search"] = { jigs: [], pages: 0, totalJigCount: 0 };
  await show("Class");
  await press("Give a JIG");
  expect([...document.querySelectorAll("dialog li div")].map((row) => row.textContent)).toEqual(["Colorsby Avi Author", "Shapes"]);
  expect(button("See more").style.display).toBe("none");
  fake.answers["class.Give"] = makeGiven();
  fake.answers["class.ListGiven"] = { jigs: [makeGiven()] };
  await press("Give Colors");
  expect(button("Colors is given")).toMatchObject({ disabled: true, textContent: "✓ Given" });
  expect(button("Give Shapes").disabled).toBe(false);
  fake.calls.length = 0;
  const box = get("dialog input[type=search]", HTMLInputElement);
  type(box, " xyz ");
  expect(fake.calls).toEqual([]);
  await submit();
  expect(textOf("dialog li, dialog [role=search] ~ p, dialog p[role=status]")).toBe("No JIG matches your search.");
  type(box, "");
  await settle();
  expect(endpointsOf(fake)).toEqual(["jig.Search", "jig.Browse"]);
  await press("All of Jigzi");
  await press("All of Jigzi");
  expect(endpointsOf(fake)).toEqual(["jig.Search", "jig.Browse", "jig.Search"]);
  expect(textOf("dialog p[role=status]")).toBe("There are no JIGs here yet.");
});

describe("instructions", () => {
  beforeEach(async () => {
    fake.answers["class.ListGiven"] = { jigs: [makeGiven({ instructions: "Go", instructionsAudio: "a1" })] };
    fake.answers["class.UpdateGiven"] = null;
    await show("Class");
    await press("Instructions for Colors");
  });

  it("sends the text as typed with the recording that is there, or null once it was deleted", async () => {
    const area = get("dialog textarea", HTMLTextAreaElement);
    expect([textOf("dialog p"), area.value]).toEqual(["Students see these before they play Colors.", "Go"]);
    type(area, " Do it ");
    fake.answers["class.UpdateGiven"] = new Refused(409);
    await press("Save", dialog());
    expect(fake.calls[0]?.[2]).toEqual({ instructions: " Do it ", instructionsAudio: "a1" });
    expect([area.value, toast()]).toEqual([" Do it ", "This KidZone is archived, so it can’t be changed."]);
    type(area, "x\ud83d");
    await press("Save", dialog());
    expect(fake.calls[1]?.[2]).toEqual({ instructions: "x\ufffd", instructionsAudio: "a1" });
    type(area, " Do it ");
    fake.answers["class.UpdateGiven"] = null;
    await press("Delete", get('dialog [data-component="AudioInput"]', HTMLElement));
    await press("Save", dialog());
    expect(fake.calls[2]?.[2]).toEqual({ instructions: " Do it ", instructionsAudio: null });
    expect(document.querySelector("dialog")).toBeNull();
    expect(mock.close).toHaveBeenCalledTimes(1);
  });
});

it("gives feedback with one sticker at most, and shows what was said", async () => {
  const feedback: ClassCreation["feedback"] = [{ id: "f1", sticker: "bravo", comment: "Nice", createdAt: "2026-12-02T00:00:00Z" }];
  await show("Class");
  await press("Give feedback: My game by Noa Example");
  expect(textOf("dialog p")).toBe("My game by Noa Example");
  expect(document.querySelector('dialog [aria-label="Feedback so far"]')).toBeNull();
  await press("Send feedback");
  expect(error()).toBe("Choose a sticker or write a comment first.");
  await press("Bravo", dialog());
  expect(error()).toBe("");
  await press("Star work", dialog());
  expect([...document.querySelectorAll('dialog [aria-pressed="true"]')].map((sticker) => sticker.textContent)).toEqual(["Star work"]);
  fake.answers["class.AddFeedback"] = null;
  fake.answers["class.ListCreations"] = { creations: [makeCreation({ feedback })] };
  await press("Send feedback");
  expect(fake.calls[0]?.[2]).toEqual({ sticker: "starWork", comment: "" });
  await press("Feedback (1): My game by Noa Example");
  expect(textOf('dialog [aria-label="Feedback so far"] li')).toBe("Nice");
  fake.answers["class.DeleteFeedback"] = null;
  fake.answers["class.ListCreations"] = { creations: [makeCreation()] };
  await press("Delete this feedback");
  expect(document.querySelector('dialog [aria-label="Feedback so far"]')).toBeNull();
  expect(toast()).toBe("Feedback deleted.");
});

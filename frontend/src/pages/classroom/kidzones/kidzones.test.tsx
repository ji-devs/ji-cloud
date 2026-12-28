import { flush } from "solid-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ClassCreation } from "../../../contract/index";
import { stubNearness, type Watched } from "../../../ui/kidzone/testing";
import { click, component, get, mount, stubBrowser, unmountAll } from "../../../ui/overlay/testing";
import { KidZones } from "./kidzones";
import { button, CLASS_ID, CREATION_ID, DAN, endpointsOf, JIG_ID, makeClass, makeCreation, makeGiven, NOA, press, Refused, settle, textOf, type, type FakeApi } from "./testing";

const fake = vi.hoisted((): FakeApi => ({ calls: [], answers: {} }));
const mock = vi.hoisted(() => ({ confirm: vi.fn(), writeText: vi.fn(() => Promise.resolve(true)) }));
vi.mock("../../../lib/async-loader", async () => (await import("./testing")).loaderOf(fake));
vi.mock("../../../ui/confirm/confirm", () => ({ confirm: mock.confirm }));
vi.mock("../../../lib/clipboard", () => ({ writeText: mock.writeText }));
vi.mock("../../../lib/paywall", () => ({ canCreateClasses: () => true }));
vi.mock("../../../ui/player-popup/player-popup", () => ({
  PlayerPopup: (props: { assetId: { jigId: string }; signedUrl?: string; onClose: () => void }) => (
    <button data-component="PlayerPopup" data-jig={props.assetId.jigId} data-url={props.signedUrl} onClick={() => props.onClose()}>
      player
    </button>
  ),
}));

const OLD = makeClass({ id: "00000000-0000-4000-8000-0000000000c2", name: "Old class", archivedAt: "2026-12-01T00:00:00Z" });
const names = (): string[] => [...document.querySelectorAll("article a")].map((link) => link.textContent);
const search = (): HTMLInputElement => get("input[type=search]", HTMLInputElement);
/** A real click: the page is drawn between two listeners. */
function realClick(element: HTMLElement): void {
  const drawAfter = (event: Event): void => {
    if (event.target instanceof Node && element.contains(event.target)) flush();
  };
  const list = document.querySelector('[data-component="KidZones"] > div');
  // Behind the list's own listener, in the same phase.
  list?.addEventListener("click", drawAfter, true);
  element.click();
  list?.removeEventListener("click", drawAfter, true);
  flush();
}

async function show(page: "Home" | "List" | "Class"): Promise<void> {
  mount(() => <KidZones page={page === "Class" ? { classId: CLASS_ID } : page} />);
  await settle();
}

let near: Watched[];
beforeEach(() => {
  vi.clearAllMocks();
  stubBrowser();
  near = stubNearness();
  URL.createObjectURL = () => "blob:picture";
  mock.confirm.mockResolvedValue(true);
  fake.calls.length = 0;
  fake.answers = {
    "class.List": { classes: [makeClass(), OLD] },
    "class.Get": makeClass(),
    "class.ListGiven": { jigs: [] },
    "class.ListCreations": { creations: [] },
  };
});
afterEach(unmountAll);

it("the home page has three links and asks nothing", async () => {
  await show("Home");
  expect([...document.querySelectorAll("a")].map((link) => [link.getAttribute("href"), link.getAttribute("target"), link.textContent.trim()])).toEqual([
    ["/classroom/kidzones", null, "KidZones"],
    ["/classroom/codes", null, "Scores"],
    ["/user/likes", null, "My likes"],
  ]);
  expect(fake.calls).toEqual([]);
});

describe("the list", () => {
  it("shows the current classes with code, count and ages", async () => {
    mount(() => <KidZones page="List" />);
    expect(document.querySelector("progress")?.getAttribute("aria-label")).toBe("Loading");
    await settle();
    expect(names()).toEqual(["Class Alef"]);
    expect(textOf("article")).toBe("Students 2Ages: up to 6 Class Alef004518");
    // The bytes of the id sum up to 0x40 + 0x80 + 0xc1.
    expect(document.querySelector("article")?.className).toContain("c1");
    await press("Copy class code 004518");
    expect(mock.writeText).toHaveBeenCalledWith("004518");
    expect(textOf('[role="status"]')).toBe("Class code 004518 copied.");
  });

  it("filters by archived and by words, and keeps the words when it is drawn again", async () => {
    await show("List");
    type(search(), " ALEF");
    expect(names()).toEqual(["Class Alef"]);
    click(button("Archived (1)"));
    expect(textOf("main, [data-component] p")).toBe("No KidZone matches your search.");
    type(search(), "");
    expect(names()).toEqual(["Old class"]);
    expect(textOf("article")).toContain("Archived");
    type(search(), "old");
    fake.answers["class.Archive"] = null;
    fake.answers["class.Delete"] = null;
    fake.answers["class.List"] = { classes: [makeClass()] };
    click(button("More for Old class"));
    expect([...document.querySelectorAll("article button")].map((element) => element.textContent.trim())).toEqual(["", "Delete"]);
    await press("Delete");
    expect(endpointsOf(fake)).toEqual(["class.List", "class.Delete", "class.List"]);
    expect(search().value).toBe("old");
    expect(textOf("p")).toBe("No KidZone matches your search.");
    // No archived ones are left, so the current ones are shown.
    expect(document.querySelector('[role="group"]')).toBeNull();
    type(search(), "");
    expect(names()).toEqual(["Class Alef"]);
  });

  it("the dots open and close the menu, a click elsewhere closes it, and an item closes it and does its work", async () => {
    await show("List");
    const dots = button("More for Class Alef");
    realClick(dots);
    expect(dots.getAttribute("aria-expanded")).toBe("true");
    realClick(dots);
    expect(dots.getAttribute("aria-expanded")).toBe("false");
    realClick(dots);
    realClick(get("h1", HTMLElement));
    expect(dots.getAttribute("aria-expanded")).toBe("false");
    realClick(dots);
    realClick(button("Manage"));
    await settle();
    expect(dots.getAttribute("aria-expanded")).toBe("false");
    expect(endpointsOf(fake)).toEqual(["class.List", "class.Get"]);
    expect(textOf("dialog h2")).toBe("Manage KidZone");
  });

  it("Escape closes the menu from the dots and from inside", async () => {
    await show("List");
    const dots = button("More for Class Alef");
    dots.focus();
    click(dots);
    const escape = (from: HTMLElement): void => {
      from.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      flush();
    };
    escape(dots);
    expect(dots.getAttribute("aria-expanded")).toBe("false");
    click(dots);
    button("Manage").focus();
    escape(button("Manage"));
    expect(dots.getAttribute("aria-expanded")).toBe("false");
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(document.activeElement).toBe(dots);
  });

  it("prints no cards of a class without students", async () => {
    fake.answers["class.List"] = { classes: [makeClass({ students: [], studentCount: 0 } as never)] };
    await show("List");
    click(button("More for Class Alef"));
    expect(button("Print cards").disabled).toBe(true);
    expect(button("Manage").disabled).toBe(false);
  });

  it("offers to try again only after a failure", async () => {
    fake.answers["class.List"] = new Refused(501);
    await show("List");
    expect(textOf("p")).toBe("ClassMate is coming soon!");
    expect(button("New KidZone").style.display).toBe("none");
    expect(() => button("Try again")).toThrow();
    unmountAll();
    fake.answers["class.List"] = new Refused(500);
    await show("List");
    fake.answers["class.List"] = { classes: [makeClass()] };
    await press("Try again");
    expect(names()).toEqual(["Class Alef"]);
    expect(button("New KidZone").style.display).toBe("");
  });
});

describe("the class page", () => {
  const bothSections = (): string[] => [...document.querySelectorAll("section")].map((section) => section.textContent.replace(/\s+/g, " ").trim());

  it("shows the class, its students and both empty lists", async () => {
    await show("Class");
    expect(textOf("h1")).toBe("Class Alef");
    expect([...document.querySelectorAll("ul li")].map((item) => item.textContent)).toEqual([NOA.name, DAN.name]);
    expect(bothSections()).toEqual([
      "JIGs they made (0)When a student shows you a JIG, it appears here.",
      "JIGs for the class (0)Give a JIGGive a JIG and it appears on every student’s page.",
    ]);
    expect(() => button("See all students")).toThrow();
    expect(button("Print the student cards").disabled).toBe(false);
  });

  it("has nothing to change on an archived class", async () => {
    fake.answers["class.Get"] = makeClass({ archivedAt: "2026-12-01T00:00:00Z" });
    fake.answers["class.ListGiven"] = { jigs: [makeGiven({ codeExpiresAt: "2020-01-01T00:00:00Z" })] };
    fake.answers["class.ListCreations"] = { creations: [makeCreation(), makeCreation({ title: "B", state: "approved", familyToken: "f" })] };
    await show("Class");
    expect([...document.querySelectorAll("button")].map((element) => element.getAttribute("aria-label") ?? element.textContent.trim())).toEqual([
      ...[NOA.name, DAN.name],
      ...["All (2)", "To approve (1)", "No feedback yet (2)"],
      ...["Play My game by Noa Example", "Give feedback: My game by Noa Example", "Delete My game by Noa Example"],
      ...["Play B by Noa Example", "Give feedback: B by Noa Example", "Copy link: B by Noa Example", "Stop sharing: B by Noa Example", "Delete B by Noa Example"],
      "Play Colors",
    ]);
    expect(textOf("h1 + span")).toBe("Archived. Students can’t sign in.");
  });

  it("shows a refused list as a note, and a refused class with the way back", async () => {
    fake.answers["class.ListGiven"] = new Refused(500);
    await show("Class");
    expect(bothSections()[1]).toBe("JIGs for the class Give a JIGThat didn’t work. Check your connection and try again.");
    unmountAll();
    fake.answers["class.Get"] = new Refused(404);
    await show("Class");
    expect(textOf("p")).toBe("We couldn’t find that KidZone. It may have been deleted.");
    expect(textOf('a[href="/classroom/kidzones"]')).toBe("Back to KidZones");
  });

  it("shows more than five students in one row until asked", async () => {
    const students = Array.from({ length: 6 }, (_, at) => ({ ...NOA, id: `s${at}`, name: `S${at}` }));
    fake.answers["class.Get"] = makeClass({ students });
    await show("Class");
    const list = get("ul", HTMLElement);
    expect(list.className).not.toContain("all");
    await press("See all students");
    expect(list.className).toContain("all");
    await press("Show in one row");
    expect(list.className).not.toContain("all");
  });

  it("shows every form of a given JIG", async () => {
    const past = "2020-01-01T00:00:00Z";
    fake.answers["class.ListGiven"] = {
      jigs: [
        makeGiven(),
        makeGiven({ title: "Late", codeExpiresAt: past, instructions: "Go", playedCount: 2 }),
        makeGiven({ title: "Gone", jig: null, codeExpiresAt: past }),
        makeGiven({ title: "No code", code: null, instructionsAudio: "a" }),
      ],
    };
    await show("Class");
    const rows = [...document.querySelectorAll("section:last-of-type li")];
    expect(rows.map((row) => [...row.querySelectorAll("h3, p, li > div button")].map((element) => element.textContent))).toEqual([
      ["Colors", "1 of 2 played", "JIG code 000077", "Add instructions"],
      ["Late", "2 of 2 played", "JIG code 000077 has run out", "Get a new code", "✓ Instructions"],
      ["Gone", "1 of 2 played", "No longer available. Students can’t see it."],
      ["No code", "1 of 2 played", "✓ Instructions"],
    ]);
    expect(rows[2]?.querySelector('[data-icon="fa-light fa-ban"]')).not.toBeNull();
    await press("Play Colors");
    expect(component("PlayerPopup").dataset["jig"]).toBe(JIG_ID);
    click(component("PlayerPopup"));
    expect(document.querySelector('[data-component="PlayerPopup"]')).toBeNull();
  });
});

describe("creations", () => {
  const titles = (): string[] => [...document.querySelectorAll("section:first-of-type h3")].map((title) => title.textContent);
  const later = (at: number): string => CREATION_ID.replace(/1$/, String(at));

  beforeEach(async () => {
    const feedback: ClassCreation["feedback"] = [{ id: "f1", sticker: "bravo", comment: "", createdAt: "2026-12-02T00:00:00Z" }];
    fake.answers["class.ListCreations"] = {
      creations: [
        makeCreation({ title: "A" }),
        makeCreation({ id: later(2), title: "B", state: "approved", familyToken: "f0", feedback }),
        makeCreation({ id: later(3), title: "C", state: "approved" }),
        makeCreation({ id: later(4), title: "D", changed: true, studentId: DAN.id }),
      ],
    };
    await show("Class");
  });

  it("says what each needs", () => {
    const actions = [...document.querySelectorAll("section:first-of-type li")].map((row) =>
      [...row.querySelectorAll("p, button")].map((element) => element.textContent.trim()).filter((text) => text !== ""),
    );
    expect(actions).toEqual([
      ["Noa Example", "Give feedback", "Play and approve"],
      ["Noa Example", "Feedback (1)", "✓ Approved to share", "Copy link", "Stop sharing"],
      ["Noa Example", "Give feedback", "The family link has run out", "Make a new link"],
      ["Dan Sample", "Give feedback", "Changed since you approved it, so the family link is closed", "Play and approve"],
    ]);
    click(button("Copy link: B by Noa Example"));
    expect(mock.writeText).toHaveBeenCalledWith(`${window.location.origin}/kids/family#f0`);
  });

  it("asks for a creation's pass when its card comes near, and not before", async () => {
    expect([near.length, endpointsOf(fake)]).toEqual([4, ["class.Get", "class.ListGiven", "class.ListCreations"]]);
    fake.calls.length = 0;
    fake.answers["class.PlayCreation"] = new Refused(403);
    near[3]?.move(true);
    await settle();
    expect(fake.calls).toEqual([["class.PlayCreation", { class_id: CLASS_ID, jig_id: later(4) }]]);
    expect([document.querySelectorAll("li iframe").length, document.querySelectorAll("section:first-of-type li img").length]).toEqual([0, 4]);
  });

  it("filters by what is missing and by one student", async () => {
    await press("To approve (2)");
    expect(titles()).toEqual(["A", "D"]);
    await press("Dan Sample");
    expect(titles()).toEqual(["D"]);
    expect(button("To approve (1)").getAttribute("aria-pressed")).toBe("true");
    await press("No feedback yet (1)");
    await press("Show everyone’s");
    expect(titles()).toEqual(["A", "C", "D"]);
    fake.answers["class.ListCreations"] = { creations: [makeCreation({ state: "approved" })] };
    await press("Dan Sample");
    fake.answers["class.DeleteCreation"] = null;
    await press("Delete D by Dan Sample");
    expect(textOf("section:first-of-type p")).toBe("Dan hasn’t shown you a JIG yet.");
    await press("Show everyone’s");
    await press("To approve (0)");
    expect(textOf("section:first-of-type p")).toBe("Nothing left here.");
  });

  it("turns Play and approve into Approve to share once it was played", async () => {
    fake.answers["class.PlayCreation"] = { url: "https://x/play#pass=pp", version: 3 };
    mock.confirm.mockResolvedValue(false);
    await press("Play and approve: A by Noa Example");
    expect(component("PlayerPopup").dataset["url"]).toBe("https://x/play#pass=pp");
    expect(mock.confirm).not.toHaveBeenCalled();
    click(component("PlayerPopup"));
    await settle();
    expect(mock.confirm).toHaveBeenCalledTimes(1);
    expect(button("Approve to share: A by Noa Example").textContent).toBe("Approve to share");
    expect(button("Play and approve: D by Dan Sample").disabled).toBe(false);
  });
});

import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defaultModules } from "../../../lib/classmate";
import * as actions from "./actions";
import { approveCreation, deleteCreation, deleteFeedback, sendFeedback, stopSharing, stopWatching, watchCreation } from "./creation-actions";
import { giveJig, newGivenCode, saveInstructions, searchJigs, startGiving, takeBack } from "./give-actions";
import { createCreateForm, createFeedbackForm, createKidZonesState, createPicker, manageDialog, type KidZonesPage, type KidZonesState, type Manage } from "./state";
import { CLASS_ID, CREATION_ID, DAN, endpointsOf, GIVEN_ID, JIG_ID, makeClass, makeCreation, makeGiven, makeJig, NOA, Refused, settle, type FakeApi } from "./testing";
import { closeDialog, openDialog, refocus, say, sayLastMessage } from "./window";

const fake = vi.hoisted((): FakeApi => ({ calls: [], answers: {} }));
const mock = vi.hoisted(() => ({ confirm: vi.fn(), dialogLimit: vi.fn(), goToUrl: vi.fn(), redirect: vi.fn(), isPro: true }));
vi.mock("../../../lib/async-loader", async () => (await import("./testing")).loaderOf(fake));
vi.mock("../../../ui/confirm/confirm", () => ({ confirm: mock.confirm }));
vi.mock("../../../ui/paywall-dialog/paywall-dialog", () => ({ dialogLimit: mock.dialogLimit }));
vi.mock("../../../lib/return-page", () => ({ redirectToNoAuth: mock.redirect }));
vi.mock("../../../lib/paywall", () => ({ canCreateClasses: () => mock.isPro }));
vi.mock("../../../lib/routes", async (original) => ({ ...(await original<object>()), goToUrl: mock.goToUrl }));

const RELOAD = ["class.Get", "class.Get", "class.ListGiven", "class.ListCreations"];
const FAILED = "That didn’t work. Check your connection and try again.";
const CLASS_PATH = { class_id: CLASS_ID };

function onClass(page: KidZonesPage = { classId: CLASS_ID }): { state: KidZonesState; manage: Manage } {
  const state = createKidZonesState(page);
  state.class.set({ kind: "Ready", value: makeClass() });
  const dialog = manageDialog(makeClass());
  if (dialog.kind !== "Manage") throw new Error("no manage");
  openDialog(state, dialog);
  return { state, manage: dialog.manage };
}

beforeEach(() => {
  vi.clearAllMocks();
  mock.isPro = true;
  mock.confirm.mockResolvedValue(true);
  fake.calls.length = 0;
  fake.answers = {
    "class.List": { classes: [makeClass()] },
    "class.Get": makeClass({ name: "Loaded" }),
    "class.ListGiven": { jigs: [makeGiven()] },
    "class.ListCreations": { creations: [makeCreation()] },
    "class.Update": null,
    "class.UpdateStudent": null,
    "class.DeleteStudent": null,
    "class.NewPassword": NOA,
    "class.Archive": null,
    "class.Delete": null,
  };
  document.body.innerHTML = "";
});
afterEach(() => void vi.useRealTimers());
// The focus moves 100 ms after an action (window.ts): let the last one finish while there is still a document.
afterAll(() => new Promise((resolve) => setTimeout(resolve, 150)));

describe("loading", () => {
  it("opens the introduction for a teacher with nothing, only at first", async () => {
    fake.answers["class.List"] = { classes: [] };
    const state = createKidZonesState("List");
    actions.refresh(state, false);
    await settle();
    expect(state.dialog.get()).toBeUndefined();
    actions.refresh(state, true);
    await settle();
    expect(state.dialog.get()?.kind).toBe("Tour");
    expect(state.classes.get()).toEqual({ kind: "Ready", value: [] });
  });

  it.each([
    [402, "Pro"],
    [403, "NotAvailable"],
    [501, "NotAvailable"],
    [404, "NotFound"],
    [409, "Archived"],
    [412, "Changed"],
    [400, "Failed"],
    [0, "Failed"],
  ])("a class answered with %i is refused as %s, and nothing else is asked", async (status, refusal) => {
    fake.answers["class.Get"] = new Refused(status);
    const state = createKidZonesState({ classId: CLASS_ID });
    actions.refresh(state, true);
    await settle();
    expect(state.class.get()).toEqual({ kind: "Refused", refusal });
    expect(fake.calls).toEqual([["class.Get", CLASS_PATH]]);
  });

  it("leads to the login when nobody is signed in", async () => {
    fake.answers["class.Get"] = new Refused(401);
    actions.refresh(createKidZonesState({ classId: CLASS_ID }), true);
    await settle();
    expect(mock.redirect).toHaveBeenCalledWith(401);
  });

  it("shows everyone's creations again when the chosen student is gone", async () => {
    const state = createKidZonesState({ classId: CLASS_ID });
    state.onlyStudent.set(DAN.id);
    actions.refresh(state, false);
    await settle();
    expect(state.onlyStudent.get()).toBe(DAN.id);
    fake.answers["class.Get"] = makeClass({ students: [NOA] });
    actions.refresh(state, false);
    await settle();
    expect(state.onlyStudent.get()).toBeUndefined();
  });

  it("asks for the given JIGs and the creations after the class", async () => {
    const state = createKidZonesState({ classId: CLASS_ID });
    fake.answers["class.ListGiven"] = new Refused(500);
    actions.refresh(state, true);
    await settle();
    expect(endpointsOf(fake)).toEqual(["class.Get", "class.ListGiven", "class.ListCreations"]);
    expect(state.given.get()).toEqual({ kind: "Refused", refusal: "Failed" });
    expect(state.creations.get()).toMatchObject({ kind: "Ready" });
  });
});

describe("creating", () => {
  it("checks name, age, long names and no names, in this order", async () => {
    const state = createKidZonesState("List");
    const form = createCreateForm();
    const errorAfter = (change?: () => void): string | undefined => {
      change?.();
      actions.createClass(state, form);
      return form.error.get();
    };
    expect(errorAfter()).toBe("Give your KidZone a name.");
    expect(errorAfter(() => form.name.set(" Class  Alef "))).toBe("Choose how old the students are.");
    expect(errorAfter(() => form.age.set("upToSix"))).toBe("Leave at least one activity on.");
    expect(errorAfter(() => form.modules.set(["Memory"]))).toBe("Add at least one student name.");
    expect(errorAfter(() => form.students.set("a".repeat(61)))).toMatch(/is too long/);
    expect(fake.calls).toEqual([]);
    form.students.set("Noa Example\nDan Sample");
    fake.answers["class.Create"] = makeClass();
    expect(errorAfter()).toBeUndefined();
    await settle();
    expect(fake.calls).toEqual([
      ["class.Create", {}, { name: "Class Alef", ageRange: "upToSix", modules: ["Memory"], students: ["Noa Example", "Dan Sample"] }],
      ["class.List", {}],
    ]);
    expect(state.dialog.get()).toMatchObject({ kind: "Live" });
    expect(state.busy.get()).toBe(false);
  });

  it("shows a refusal in the form, which stays", async () => {
    const state = createKidZonesState("List");
    actions.startCreate(state);
    const dialog = state.dialog.get();
    if (dialog?.kind !== "Create") throw new Error("no form");
    dialog.form.name.set("A");
    dialog.form.age.set("upToSix");
    dialog.form.students.set("B");
    fake.answers["class.Create"] = new Refused(400);
    dialog.form.modules.set([]);
    actions.createClass(state, dialog.form);
    expect([dialog.form.error.get(), fake.calls]).toEqual(["Leave at least one activity on.", []]);
    dialog.form.modules.set(["Memory"]);
    actions.createClass(state, dialog.form);
    await settle();
    expect(dialog.form.error.get()).toBe(FAILED);
    expect(state.dialog.get()).toBe(dialog);
    expect(state.toast.get()).toBeUndefined();
    expect(endpointsOf(fake)).toEqual(["class.Create"]);
  });

  it("closes the introduction and then shows the limit to a teacher without Pro", () => {
    vi.useFakeTimers();
    mock.isPro = false;
    const state = createKidZonesState("List");
    openDialog(state, { kind: "Create", form: createCreateForm() });
    actions.startCreate(state);
    expect(state.dialog.get()).toBeUndefined();
    expect(mock.dialogLimit).not.toHaveBeenCalled();
    vi.advanceTimersByTime(50);
    expect(mock.dialogLimit).toHaveBeenCalledWith("KidZones are part of our Pro and school plans.\nUpgrade now to give your students their own place to play and create.");
    startGiving(state, CLASS_ID);
    expect(state.dialog.get()).toBeUndefined();
    expect(mock.dialogLimit).toHaveBeenLastCalledWith("Giving JIGs to a class is part of our Pro and school plans.");
  });
});

describe("Manage", () => {
  it("sends one field and null for the others, then loads the window and the page", async () => {
    const { state, manage } = onClass();
    actions.renameClass(state, manage, " Class  Bet ");
    await settle();
    expect(fake.calls[0]).toEqual(["class.Update", CLASS_PATH, { name: "Class Bet", ageRange: null, modules: null }]);
    expect(endpointsOf(fake).slice(1)).toEqual(RELOAD);
    expect(manage.class.get().name).toBe("Loaded");
    expect(state.toast.get()).toBe("Saved.");
  });

  it("asks nothing for what is there already, and puts back what cannot be", () => {
    const { state, manage } = onClass();
    actions.renameClass(state, manage, "Class  Alef ");
    actions.setAge(state, manage, "upToSix");
    actions.renameStudent(state, manage, NOA, " Noa Example");
    expect(state.toast.get()).toBeUndefined();
    actions.renameClass(state, manage, " ");
    expect(state.toast.get()).toBe("A KidZone needs a name.");
    actions.setModules(state, manage, []);
    expect(state.toast.get()).toBe("Leave at least one activity on.");
    actions.renameStudent(state, manage, NOA, "");
    expect(state.toast.get()).toBe("A student needs a name.");
    expect(fake.calls).toEqual([]);
  });

  it("saves a second change after the first, and then loads the class once", async () => {
    const { state, manage } = onClass();
    actions.setAge(state, manage, "sevenToNine");
    actions.setModules(state, manage, ["Memory"]);
    await settle();
    expect(fake.calls.slice(0, 2)).toEqual([
      ["class.Update", CLASS_PATH, { name: null, ageRange: "sevenToNine", modules: null }],
      ["class.Update", CLASS_PATH, { name: null, ageRange: null, modules: ["Memory"] }],
    ]);
    expect(endpointsOf(fake).slice(2)).toEqual(RELOAD);
  });

  it("keeps what is changed while the class is loaded again after another change", async () => {
    const { state, manage } = onClass();
    let answerGet: (value: unknown) => void = () => undefined;
    fake.answers["class.Get"] = () => new Promise((resolve) => (answerGet = resolve));
    actions.setModules(state, manage, ["Memory"]);
    await settle();
    actions.setModules(state, manage, ["Memory", "Cover"]);
    fake.answers["class.Get"] = makeClass({ name: "Loaded" });
    answerGet(makeClass({ name: "Too early" }));
    await Promise.resolve();
    await Promise.resolve();
    expect(manage.class.get().name).not.toBe("Too early");
    await settle();
    expect(fake.calls.filter(([key]) => key === "class.Update")).toHaveLength(2);
    expect(manage.class.get().name).toBe("Loaded");
  });

  it("shows the activities of another age at once", () => {
    const { state, manage } = onClass();
    actions.setAge(state, manage, "tenAndOver");
    expect(manage.class.get()).toMatchObject({ ageRange: "tenAndOver", modules: defaultModules("tenAndOver") });
  });

  it("removes a student after the change that is still being saved", async () => {
    const { state, manage } = onClass();
    actions.renameStudent(state, manage, NOA, "Noa Sample");
    actions.removeStudent(state, manage, DAN);
    await settle();
    expect(endpointsOf(fake).slice(0, 1)).toEqual(["class.UpdateStudent"]);
    expect(endpointsOf(fake)).toContain("class.DeleteStudent");
  });

  it("loads the class also after a refused change, and says the refusal", async () => {
    const { state, manage } = onClass();
    fake.answers["class.UpdateStudent"] = new Refused(409);
    actions.renameStudent(state, manage, NOA, "Noa Sample");
    await settle();
    expect(fake.calls[0]).toEqual(["class.UpdateStudent", { class_id: CLASS_ID, student_id: NOA.id }, { name: "Noa Sample" }]);
    expect(endpointsOf(fake).slice(1)).toEqual(RELOAD);
    expect(state.toast.get()).toBe("This KidZone is archived, so it can’t be changed.");
    fake.calls.length = 0;
    fake.answers["class.Get"] = new Refused(500);
    actions.renameStudent(state, manage, NOA, "Noa Sample");
    await settle();
    expect(endpointsOf(fake)).toEqual(["class.UpdateStudent", "class.Get"]);
    expect(state.toast.get()).toBe(FAILED);
  });

  it("adds students, or says in the form why not", async () => {
    const { state, manage } = onClass();
    actions.addStudents(state, manage);
    expect(manage.error.get()).toBe("Type at least one name.");
    manage.add.set("Gil Demo");
    fake.answers["class.AddStudents"] = new Refused(402);
    actions.addStudents(state, manage);
    await settle();
    expect(manage.error.get()).toBe("KidZones are part of the Pro plan. Upgrade to add classes and students.");
    expect(manage.add.get()).toBe("Gil Demo");
    fake.answers["class.AddStudents"] = makeClass({ name: "More" });
    fake.calls.length = 0;
    actions.addStudents(state, manage);
    await settle();
    expect(fake.calls[0]).toEqual(["class.AddStudents", CLASS_PATH, { names: ["Gil Demo"] }]);
    expect(endpointsOf(fake).slice(1)).toEqual(RELOAD.slice(1));
    expect([manage.add.get(), manage.error.get(), manage.class.get().name]).toEqual(["", undefined, "More"]);
    expect(state.toast.get()).toBe("1 student added. Remember to print their cards.");
  });

  it("removes a student and makes a password only after a yes", async () => {
    const { state, manage } = onClass();
    mock.confirm.mockResolvedValueOnce(false);
    actions.removeStudent(state, manage, DAN);
    await settle();
    expect(fake.calls).toEqual([]);
    actions.removeStudent(state, manage, DAN);
    await settle();
    expect(fake.calls[0]).toEqual(["class.DeleteStudent", { class_id: CLASS_ID, student_id: DAN.id }]);
    expect(endpointsOf(fake).slice(1)).toEqual(RELOAD);
    expect(state.toast.get()).toBe("Dan Sample removed.");
    actions.newPassword(state, manage, NOA);
    await settle();
    expect(state.toast.get()).toBe("New password for Noa Example. Print a new card.");
    fake.answers["class.DeleteStudent"] = new Refused(404);
    fake.calls.length = 0;
    actions.removeStudent(state, manage, DAN);
    await settle();
    expect(endpointsOf(fake)).toEqual(["class.DeleteStudent"]);
  });
});

describe("archive and delete", () => {
  it("archives, closes the window and loads the page", async () => {
    const { state } = onClass();
    actions.archiveClass(state, makeClass());
    await settle();
    expect(mock.confirm.mock.calls[0]?.[0]).toMatchObject({ title: "Archive Class Alef?", confirmText: "Archive" });
    expect(endpointsOf(fake)).toEqual(["class.Archive", "class.Get", "class.ListGiven", "class.ListCreations"]);
    expect([state.dialog.get(), state.toast.get()]).toEqual([undefined, "KidZone archived."]);
  });

  it("goes from the class page to the list, and loads the list on it", async () => {
    const { state } = onClass();
    actions.deleteClass(state, makeClass());
    await settle();
    expect(mock.goToUrl.mock.calls).toEqual([["/classroom/kidzones"]]);
    expect(endpointsOf(fake)).toEqual(["class.Delete"]);
    // The next page says it, once.
    expect(state.toast.get()).toBeUndefined();
    const next = createKidZonesState("List");
    sayLastMessage(next);
    expect(next.toast.get()).toBe("KidZone deleted.");
    const later = createKidZonesState("List");
    sayLastMessage(later);
    expect(later.toast.get()).toBeUndefined();
    actions.deleteClass(createKidZonesState("List"), makeClass());
    await settle();
    expect(endpointsOf(fake)).toEqual(["class.Delete", "class.Delete", "class.List"]);
  });

  it("leaves the live window for the class, unless it is there", () => {
    actions.goToClass(createKidZonesState({ classId: CLASS_ID }), CLASS_ID);
    expect(mock.goToUrl).not.toHaveBeenCalled();
    actions.goToClass(createKidZonesState("List"), CLASS_ID);
    expect(mock.goToUrl.mock.calls).toEqual([[`/classroom/kidzones/${CLASS_ID}`]]);
  });
});

describe("giving", () => {
  it.each([
    [404, "This JIG can’t be given. It may have been deleted."],
    [400, "The class has this JIG already."],
    [500, FAILED],
  ])("says why a JIG was refused with %i", async (status, message) => {
    const { state } = onClass();
    fake.answers["class.Give"] = new Refused(status);
    giveJig(state, CLASS_ID, makeJig(JIG_ID, "Colors"));
    await settle();
    expect(state.toast.get()).toBe(message);
  });

  const picker = createPicker(CLASS_ID);

  it("asks for each source and page, and ignores an earlier search that answers late", async () => {
    const state = createKidZonesState({ classId: CLASS_ID });
    let answerMine: ((value: unknown) => void) | undefined;
    fake.answers["jig.Browse"] = () => new Promise((resolve) => (answerMine = resolve));
    fake.answers["jig.Search"] = { jigs: [makeJig(JIG_ID, "Colors")], pages: 2, totalJigCount: 2 };
    searchJigs(state, picker, false);
    picker.source.set("Jigzi");
    searchJigs(state, picker, false);
    await settle();
    answerMine?.({ jigs: [], pages: 1, totalJigCount: 0 });
    await settle();
    expect(picker.found.get()).toMatchObject({ kind: "Ready", value: [{ id: JIG_ID }] });
    expect(picker.more.get()).toBe(true);
    // Typed, but not searched for yet.
    picker.query.set("sha");
    searchJigs(state, picker, true);
    await settle();
    expect(picker.found.get()).toMatchObject({ value: [{ id: JIG_ID }, { id: JIG_ID }] });
    expect(picker.more.get()).toBe(false);
    picker.source.set("Mine");
    searchJigs(state, picker, false);
    await settle();
    const all = { isPublished: true, privacyLevel: ["public"], blocked: false };
    expect(fake.calls).toEqual([
      ["jig.Browse", {}, { isPublished: true, authorId: "me", draftOrLive: "live", page: 0 }],
      ["jig.Search", {}, { ...all, page: 0 }],
      ["jig.Search", {}, { ...all, page: 1 }],
      ["jig.Search", {}, { q: "sha", page: 0, isPublished: true, authorId: "me" }],
    ]);
  });

  it("keeps what was found when the next page fails", async () => {
    const state = createKidZonesState({ classId: CLASS_ID });
    const found = picker.found.get();
    fake.answers["jig.Search"] = new Refused(500);
    searchJigs(state, picker, true);
    await settle();
    expect([picker.found.get(), state.toast.get()]).toEqual([found, FAILED]);
    searchJigs(state, picker, false);
    await settle();
    expect(picker.found.get()).toEqual({ kind: "Refused", refusal: "Failed" });
  });

  it("gives, renews, explains and takes back, and loads the list only after a yes", async () => {
    const state = createKidZonesState({ classId: CLASS_ID });
    const given = makeGiven();
    const after = async (act: () => void): Promise<unknown[]> => {
      fake.calls.length = 0;
      act();
      await settle();
      return [state.toast.get(), ...fake.calls];
    };
    const path = { class_id: CLASS_ID, given_jig_id: GIVEN_ID };
    const list = ["class.ListGiven", CLASS_PATH];
    fake.answers["class.Give"] = given;
    expect(await after(() => giveJig(state, CLASS_ID, makeJig(JIG_ID, "Colors")))).toEqual([
      "“Colors” is on every student’s page.",
      ["class.Give", CLASS_PATH, { jigId: JIG_ID }],
      list,
    ]);
    fake.answers["class.NewGivenCode"] = makeGiven({ code: 78 });
    expect(await after(() => newGivenCode(state, CLASS_ID, given))).toEqual(["The new JIG code is 000078.", ["class.NewGivenCode", path], list]);
    fake.answers["class.UpdateGiven"] = null;
    expect(await after(() => saveInstructions(state, CLASS_ID, given, " Do it ", null))).toEqual([
      "Instructions saved.",
      ["class.UpdateGiven", path, { instructions: " Do it ", instructionsAudio: null }],
      list,
    ]);
    fake.answers["class.TakeBack"] = null;
    expect(await after(() => takeBack(state, CLASS_ID, given))).toEqual(["JIG taken back.", ["class.TakeBack", path], list]);
    fake.answers["class.TakeBack"] = new Refused(404);
    expect(await after(() => takeBack(state, CLASS_ID, given))).toEqual(["We couldn’t find that KidZone. It may have been deleted.", ["class.TakeBack", path]]);
  });
});

describe("creations", () => {
  const path = { class_id: CLASS_ID, jig_id: CREATION_ID };

  it("plays before it asks to approve, and approves the version that was played", async () => {
    const { state } = onClass();
    const creation = makeCreation();
    fake.answers["class.PlayCreation"] = { url: "https://x/play#pass=pp", version: 3 };
    fake.answers["class.ApproveCreation"] = new Refused(412);
    approveCreation(state, CLASS_ID, creation);
    await settle();
    expect(mock.confirm).not.toHaveBeenCalled();
    const watching = state.watching.get();
    if (watching === undefined) throw new Error("nothing plays");
    expect(watching).toEqual({ creation, playUrl: "https://x/play#pass=pp", thenApprove: true });
    stopWatching(state, CLASS_ID, watching);
    await settle();
    expect(mock.confirm.mock.calls[0]?.[0]).toMatchObject({
      title: "Approve My game?",
      message:
        "Noa gets a link to share it with family. Anyone with the link can play the JIG and see Noa’s first name. It works for a year, and you can stop it at any time.",
      cancelText: "Not now",
    });
    expect(fake.calls).toEqual([
      ["class.PlayCreation", path],
      ["class.ApproveCreation", path, { version: 3 }],
      ["class.ListCreations", CLASS_PATH],
    ]);
    expect(state.toast.get()).toBe("The student changed that JIG. Play it again before you approve it.");
    expect(state.seen.get().size).toBe(0);
  });

  it("only plays after Play, and loads the list when that is refused", async () => {
    const { state } = onClass();
    fake.answers["class.PlayCreation"] = new Refused(404);
    watchCreation(state, CLASS_ID, makeCreation(), false);
    await settle();
    expect(endpointsOf(fake)).toEqual(["class.PlayCreation", "class.ListCreations"]);
    expect([state.watching.get(), state.toast.get()]).toEqual([undefined, "That JIG isn’t here any more. The student may be changing it, or deleted it."]);
    stopWatching(state, CLASS_ID, { creation: makeCreation(), playUrl: "", thenApprove: false });
    await settle();
    expect(fake.calls).toHaveLength(2);
  });

  it("sends feedback, or keeps the window with what was typed", async () => {
    const { state } = onClass();
    const form = createFeedbackForm(makeCreation(), "Noa Example");
    openDialog(state, { kind: "Feedback", classId: CLASS_ID, form });
    sendFeedback(state, CLASS_ID, form);
    expect(form.error.get()).toBe("Choose a sticker or write a comment first.");
    form.comment.set(" Nice ");
    fake.answers["class.AddFeedback"] = new Refused(404);
    sendFeedback(state, CLASS_ID, form);
    await settle();
    expect(form.error.get()).toMatch(/^That JIG isn’t here any more/);
    expect(state.dialog.get()?.kind).toBe("Feedback");
    fake.answers["class.AddFeedback"] = null;
    fake.calls.length = 0;
    sendFeedback(state, CLASS_ID, form);
    await settle();
    expect(fake.calls).toEqual([["class.AddFeedback", path, { sticker: null, comment: "Nice" }], ["class.ListCreations", CLASS_PATH]]);
    expect([state.dialog.get(), state.toast.get()]).toEqual([undefined, "Noa can see your feedback now."]);
    fake.answers["class.DeleteFeedback"] = null;
    deleteFeedback(state, CLASS_ID, CREATION_ID, "f1");
    await settle();
    expect(fake.calls[2]).toEqual(["class.DeleteFeedback", { ...path, feedback_id: "f1" }]);
    expect(state.toast.get()).toBe("Feedback deleted.");
  });
});

describe("what cannot be undone asks first, and sends exactly one thing", () => {
  const creationPath = { class_id: CLASS_ID, jig_id: CREATION_ID };
  const listed = [["class.ListCreations", CLASS_PATH]];
  const loaded = [["class.Get", CLASS_PATH], ["class.ListGiven", CLASS_PATH], ...listed];
  type Act = (state: KidZonesState, manage: Manage) => void;
  const cases: readonly [name: string, act: Act, title: string, confirmText: string, calls: unknown[][], toast: string | undefined][] = [
    ["archiveClass", (state) => actions.archiveClass(state, makeClass()), "Archive Class Alef?", "Archive", [["class.Archive", CLASS_PATH], ...loaded], "KidZone archived."],
    ["deleteClass", (state) => actions.deleteClass(state, makeClass()), "Delete Class Alef?", "Delete", [["class.Delete", CLASS_PATH]], undefined],
    [
      "newPassword",
      (state, manage) => actions.newPassword(state, manage, DAN),
      "New password for Dan Sample?",
      "New password",
      [["class.NewPassword", { class_id: CLASS_ID, student_id: DAN.id }], ["class.Get", CLASS_PATH], ...loaded],
      "New password for Dan Sample. Print a new card.",
    ],
    [
      "approveCreation",
      (state) => {
        state.seen.set(new Map([[CREATION_ID, 3]]));
        approveCreation(state, CLASS_ID, makeCreation());
      },
      "Approve My game?",
      "Approve",
      [["class.ApproveCreation", creationPath, { version: 3 }], ...listed],
      "Approved. Noa has a link to share now.",
    ],
    ["stopSharing", (state) => stopSharing(state, CLASS_ID, makeCreation()), "Stop sharing My game?", "Stop sharing", [["class.StopSharing", creationPath], ...listed], "The link is closed."],
    ["deleteCreation", (state) => deleteCreation(state, CLASS_ID, makeCreation()), "Delete My game?", "Delete", [["class.DeleteCreation", creationPath], ...listed], "JIG deleted."],
  ];
  it.each(cases)("%s", async (_name, act, title, confirmText, calls, toast) => {
    Object.assign(fake.answers, { "class.ApproveCreation": null, "class.StopSharing": null, "class.DeleteCreation": null });
    const { state, manage } = onClass();
    mock.confirm.mockResolvedValueOnce(false);
    act(state, manage);
    await settle();
    expect(mock.confirm.mock.calls).toEqual([[expect.objectContaining({ title, confirmText })]]);
    expect([fake.calls, state.toast.get()]).toEqual([[], undefined]);
    act(state, manage);
    await settle();
    expect([fake.calls, state.toast.get()]).toEqual([calls, toast]);
  });
});

describe("focus and toast", () => {
  it("shows a message for five seconds, counted from the last one", () => {
    vi.useFakeTimers();
    const state = createKidZonesState("Home");
    say(state, "one");
    vi.advanceTimersByTime(3_000);
    say(state, "two");
    vi.advanceTimersByTime(4_999);
    expect(state.toast.get()).toBe("two");
    vi.advanceTimersByTime(1);
    expect(state.toast.get()).toBeUndefined();
  });

  it("gives focus back 50 ms after the window closed, to what had it before the first one", () => {
    vi.useFakeTimers();
    document.body.innerHTML = "<button>a</button><button>b</button><h2 tabindex='-1'></h2>";
    const [first, second] = document.querySelectorAll("button");
    const state = createKidZonesState("List");
    first?.focus();
    openDialog(state, { kind: "Create", form: createCreateForm() });
    second?.focus();
    openDialog(state, { kind: "Cards", class: makeClass() });
    closeDialog(state);
    vi.advanceTimersByTime(49);
    expect(document.activeElement).toBe(second);
    vi.advanceTimersByTime(1);
    expect(document.activeElement).toBe(first);
  });

  it("gives focus back to the same button when the page was drawn again meanwhile", () => {
    vi.useFakeTimers();
    document.body.innerHTML = "<button>a</button><button>b</button>";
    const state = createKidZonesState("List");
    document.querySelectorAll("button")[1]?.focus();
    openDialog(state, { kind: "Create", form: createCreateForm() });
    document.body.innerHTML = "<button>a</button><button>b</button>";
    closeDialog(state);
    vi.advanceTimersByTime(50);
    expect(document.activeElement).toBe(document.querySelectorAll("button")[1]);
  });

  it("moves focus to the heading only when nothing has it", () => {
    vi.useFakeTimers();
    document.body.innerHTML = "<button>a</button><h2 tabindex='-1'></h2>";
    const heading = document.querySelector("h2") ?? undefined;
    document.querySelector("button")?.focus();
    refocus(heading);
    vi.advanceTimersByTime(100);
    expect(document.activeElement?.tagName).toBe("BUTTON");
    document.querySelector("button")?.blur();
    refocus(heading);
    vi.advanceTimersByTime(100);
    expect(document.activeElement).toBe(heading);
  });
});

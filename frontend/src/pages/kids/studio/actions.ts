// Moving through the studio, saving, trying and showing the JIG
// (frontend/apps/crates/entry/kids/src/kidzone/studio/mod.rs:156-321).
//
// Consumers: studio.tsx and its parts. Cases: studio.test.tsx.
import type { JigId, ModuleKind } from "../../../contract/index";
import { MODULE_KIND_STR } from "../../../lib/module-kind";
import { trimText } from "../../../lib/module-body/word-puzzles/domain";
import { moduleKindText, STR_MODULE_DISPLAY_NAME } from "../../../ui/module-kind/module-kind";
import { createJig, playJig, saveJig, submitJig } from "../kidzone/api";
import { spawn } from "../kidzone/spawn";
import { isCardActivity } from "./cards/state";
import { newEditor, type Editor } from "./editor";
import { instructionsOf } from "./instructions";
import { refuse, type Studio } from "./state";

const STR_LEGACY = "Legacy";

/** ModuleKind::display_name */
export function displayName(kind: ModuleKind): string {
  return moduleKindText(STR_MODULE_DISPLAY_NAME, MODULE_KIND_STR[kind]) ?? STR_LEGACY;
}

export function choose(studio: Studio, kind: ModuleKind): void {
  const old = studio.kind.get();
  // The four card activities share what was made so far
  const isSame = old !== null && (old === kind || (isCardActivity(old) && isCardActivity(kind)));
  if (isSame) openActivity(studio, kind);
  else if (old !== null && hasMade(studio, old)) studio.window.set({ type: "Replace", kind });
  else replaceActivity(studio, kind);
}

/** Whether the activity is more than it was when it was new. */
function hasMade(studio: Studio, kind: ModuleKind): boolean {
  const written = (editor: Editor | null): string => JSON.stringify(editor?.write(kind, null)) ?? "";
  return written(studio.editor.get()) !== written(newEditor(kind, studio.age));
}

/** Takes another activity, without what was made in the last one. */
export function replaceActivity(studio: Studio, kind: ModuleKind): void {
  studio.window.setNeq(null);
  studio.editor.set(newEditor(kind, studio.age));
  studio.changed.setNeq(studio.title.get() !== "" || studio.instructions.get() !== "" || studio.said.audio.get() !== null);
  openActivity(studio, kind);
}

function openActivity(studio: Studio, kind: ModuleKind): void {
  studio.kind.set(kind);
  studio.error.set(null);
  studio.step.set("Make");
}

/** On to telling people what to do. */
export function next(studio: Studio): void {
  studio.error.setNeq(null);
  studio.step.set("Say");
}

/** The name of a JIG that isn't given one. Numbered, so that no two look the same. */
export function usualTitle(studio: Studio, kind: ModuleKind): string {
  const name = `My ${displayName(kind)}`;
  let title = name;
  for (let number = 2; studio.titles.includes(title); number++) title = `${name} ${number}`;
  return title;
}

export function back(studio: Studio): void {
  const first = studio.id !== null ? "Make" : "Choose";
  const step = studio.step.get();
  if (step === first) leave(studio);
  else studio.step.set(step === "Say" ? "Make" : "Choose");
  studio.error.set(null);
}

function leave(studio: Studio): void {
  if (studio.changed.get()) studio.window.set({ type: "Leave" });
  else studio.exits.resume();
}

/** Saves if anything changed. Gives the JIG, or shows what went wrong. */
async function save(studio: Studio): Promise<JigId | undefined> {
  const { id } = studio;
  if (id !== null && !studio.changed.get()) return id;
  const kind = studio.kind.get();
  if (kind === null) return undefined;
  const typed = trimText(studio.title.get());
  const title = typed === "" ? usualTitle(studio, kind) : typed;
  const body = studio.editor.get()?.write(kind, studio.saved);
  if (body === undefined) return undefined;
  const assist = instructionsOf(body);
  if (assist !== undefined) {
    const text = trimText(studio.instructions.get());
    assist.text = text === "" ? null : text;
    assist.audio = studio.said.audio.get();
  }
  // Changes made while it's being saved count as new ones
  studio.changed.set(false);
  const result = id === null ? await createJig({ title, body }) : await saveJig(id, { title, body });
  if (!result.ok) {
    studio.changed.set(true);
    refuse(studio, result.error);
    return undefined;
  }
  const savedId = id ?? result.value;
  if (savedId === null) return undefined;
  studio.id = savedId;
  studio.saved = body;
  return savedId;
}

/** Does one thing at a time, with the buttons off meanwhile. */
function run(studio: Studio, job: () => Promise<void>): void {
  if (studio.busy.replace(true)) return;
  spawn(async () => {
    await job();
    studio.busy.set(false);
  });
}

export function tryIt(studio: Studio): void {
  run(studio, async () => {
    const id = await save(studio);
    if (id === undefined) return;
    const play = await playJig(id);
    if (play.ok) studio.window.set({ type: "Play", id, play: play.value });
    else refuse(studio, play.error);
  });
}

export function saveAndLeave(studio: Studio): void {
  run(studio, async () => {
    if ((await save(studio)) !== undefined && !studio.left) studio.exits.resume();
  });
}

export function showTeacher(studio: Studio): void {
  run(studio, async () => {
    const id = await save(studio);
    if (id === undefined) return;
    const result = await submitJig(id);
    if (studio.left) return;
    if (result.ok) studio.exits.resumeAfterShowing();
    else refuse(studio, result.error);
  });
}

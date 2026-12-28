// Opening the studio (frontend/apps/crates/entry/kids/src/kidzone/studio/mod.rs:96-154).
//
// Owns: createNewStudio and openStudio, both of which a handler may call. Consumer: the student's page.
// Cases: studio.test.tsx.
import type { ClassAgeRange, StudentJig, StudentJigListResponse } from "../../../contract/index";
import { openEditor } from "./editor";
import { instructionsOf } from "./instructions";
import { createStudio, type Studio, type StudioExits } from "./state";
import { createVoice } from "./voice/state";

/** To make a new JIG. */
export function createNewStudio(exits: StudioExits, age: ClassAgeRange, made: StudentJigListResponse): Studio {
  return createStudio({
    exits,
    age,
    modules: made.modules,
    titles: made.jigs.map(({ title }) => title),
    step: "Choose",
    kind: null,
    id: null,
    openedAs: "draft",
    saved: null,
    title: "",
    editor: null,
    instructions: "",
    said: createVoice(null, { optional: true }),
  });
}

/** To go on with a JIG. `titles` are the names of the student's other JIGs. */
export function openStudio(exits: StudioExits, age: ClassAgeRange, jig: StudentJig, titles: readonly string[] = []): Studio {
  const instructions = instructionsOf(jig.body);
  return createStudio({
    exits,
    age,
    modules: [],
    titles,
    step: "Make",
    kind: jig.kind,
    id: jig.id,
    openedAs: jig.state,
    saved: jig.body,
    title: jig.title,
    editor: openEditor(jig.body, age),
    instructions: instructions?.text ?? "",
    said: createVoice(instructions?.audio ?? null, { optional: true }),
  });
}

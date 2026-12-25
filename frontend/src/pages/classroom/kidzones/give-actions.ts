// Giving JIGs to the class: finding one, giving it, its instructions, a new code, taking it back
// (frontend/apps/crates/entry/classroom/src/kidzones/give.rs:57-181).
//
// Consumers: actions, given-section and the windows of pages/classroom/kidzones.
// Cases: actions.test.ts.
import type { AudioId, ClassId, Client, GivenJig, JigResponse } from "../../../contract/index";
import { canCreateClasses } from "../../../lib/paywall";
import { jigCodeToString } from "../../../lib/routes";
import { dialogLimit } from "../../../ui/paywall-dialog/paywall-dialog";
import * as api from "./api";
import { createPicker, LOADING, type KidZonesState, type Picker } from "./state";
import { closeDialog, confirmThen, openDialog, refocus, refused, runRequest, say, spawn, type LastStep } from "./window";

/** Loads the list; the step it returns draws it. */
export async function refreshGiven(state: KidZonesState, client: Client, id: ClassId): Promise<LastStep> {
  const answer = await api.listGiven(client, id);
  return () => {
    const previous = state.given.replace(answer.ok ? { kind: "Ready", value: answer.value } : { kind: "Refused", refusal: answer.error });
    if (previous.kind !== "Loading") refocus(state.givenHeading);
  };
}

export function startGiving(state: KidZonesState, id: ClassId): void {
  if (!canCreateClasses()) {
    dialogLimit("Giving JIGs to a class is part of our Pro and school plans.");
    return;
  }
  const picker = createPicker(id);
  searchJigs(state, picker, false);
  openDialog(state, { kind: "Give", picker });
}

/**
 * Looks again from the start, or with `isMore` adds the next page to what was found.
 * Legacy behavior: "See more" asks for the words in the box, also when they were not searched for yet
 * (frontend/apps/crates/entry/classroom/src/kidzones/give.rs:89-120, PB-Q-classroom-kidzones-14).
 */
export function searchJigs(state: KidZonesState, picker: Picker, isMore: boolean): void {
  picker.latest += 1;
  const { latest } = picker;
  if (!isMore) {
    picker.nextPage = 0;
    picker.more.setNeq(false);
    picker.found.set(LOADING);
  }
  spawn(async (client) => {
    const answer = await api.findJigs(client, picker.source.get(), picker.query.get(), picker.nextPage);
    if (picker.latest !== latest) return;
    if (answer.ok) {
      const found = picker.found.get();
      const before = isMore && found.kind === "Ready" ? found.value : [];
      picker.nextPage += 1;
      picker.more.setNeq(picker.nextPage < answer.value.pages);
      picker.found.set({ kind: "Ready", value: [...before, ...answer.value.jigs] });
    }
    // Keep what was already found.
    else if (isMore) say(state, api.refusalMessage(answer.error));
    else picker.found.set({ kind: "Refused", refusal: answer.error });
  });
}

export function giveJig(state: KidZonesState, id: ClassId, jig: JigResponse): void {
  runRequest(state, async (client) => {
    const answer = await api.giveJig(client, id, jig.id);
    if (!answer.ok) return refused(state, answer.error);
    const draw = await refreshGiven(state, client, id);
    return () => {
      draw();
      say(state, `“${jig.jigData.displayName}” is on every student’s page.`);
    };
  });
}

export function takeBack(state: KidZonesState, id: ClassId, given: GivenJig): void {
  const question = {
    title: `Take back ${given.title}?`,
    message: "It goes from every student’s page and its JIG code stops working. The record of who played it is deleted too.",
    confirmText: "Take back",
    cancelText: "Cancel",
  };
  confirmThen(question, () =>
    runRequest(state, async (client) => {
      const answer = await api.takeBackJig(client, id, given.id);
      if (!answer.ok) return refused(state, answer.error);
      const draw = await refreshGiven(state, client, id);
      return () => {
        draw();
        say(state, "JIG taken back.");
      };
    }),
  );
}

export function newGivenCode(state: KidZonesState, id: ClassId, given: GivenJig): void {
  runRequest(state, async (client) => {
    const answer = await api.newGivenCode(client, id, given.id);
    if (!answer.ok) return refused(state, answer.error);
    const draw = await refreshGiven(state, client, id);
    return () => {
      draw();
      const { code } = answer.value;
      if (code !== null) say(state, `The new JIG code is ${jigCodeToString(code)}.`);
    };
  });
}

export function saveInstructions(state: KidZonesState, id: ClassId, given: GivenJig, text: string, audio: AudioId | null): void {
  runRequest(state, async (client) => {
    const answer = await api.setInstructions(client, id, given.id, text, audio);
    if (!answer.ok) return refused(state, answer.error);
    const draw = await refreshGiven(state, client, id);
    return () => {
      draw();
      closeDialog(state);
      say(state, "Instructions saved.");
    };
  });
}

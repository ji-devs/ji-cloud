// What the students made and showed: playing it, feedback, and approving a JIG so that its student gets a link for the
// family (frontend/apps/crates/entry/classroom/src/kidzones/creations.rs:84-275, 604-611).
//
// Consumers: actions, creations-section and the feedback window of pages/classroom/kidzones.
// Cases: actions.test.ts.
import type { ClassCreation, ClassId, Client, FeedbackId, JigId } from "../../../contract/index";
import { firstName, validateFeedback } from "../../../lib/classmate";
import { writeText } from "../../../lib/clipboard";
import { familyUrl } from "../../../ui/kidzone/cards";
import * as api from "./api";
import { studentName, type FeedbackForm, type KidZonesState, type Watching } from "./state";
import { closeDialog, confirmThen, refocus, runRequest, say, type LastStep } from "./window";

const STR_CANCEL = "Cancel";

function creationRefusal(refusal: api.Refusal): string {
  if (refusal === "NotFound") return "That JIG isn’t here any more. The student may be changing it, or deleted it.";
  if (refusal === "Changed") return "The student changed that JIG. Play it again before you approve it.";
  return api.refusalMessage(refusal);
}

/** Loads the list; the step it returns draws it. */
export async function refreshCreations(state: KidZonesState, client: Client, id: ClassId): Promise<LastStep> {
  const answer = await api.listCreations(client, id);
  return () => {
    const previous = state.creations.replace(answer.ok ? { kind: "Ready", value: answer.value } : { kind: "Refused", refusal: answer.error });
    if (previous.kind !== "Loading") refocus(state.creationsHeading);
  };
}

/**
 * Changes a creation and loads the list again, also after a refusal: that often means the student took it back to
 * change it.
 */
function changeCreation(state: KidZonesState, id: ClassId, request: (client: Client) => Promise<api.Answer<unknown>>, done: string): void {
  runRequest(state, async (client) => {
    const answer = await request(client);
    const draw = await refreshCreations(state, client, id);
    return () => {
      draw();
      say(state, answer.ok ? done : creationRefusal(answer.error));
    };
  });
}

export function watchCreation(state: KidZonesState, id: ClassId, creation: ClassCreation, thenApprove: boolean): void {
  runRequest(state, async (client) => {
    const answer = await api.playCreation(client, id, creation.id);
    if (answer.ok) {
      const { url, version } = answer.value;
      return () => {
        // Approving is for this version, not one the teacher hasn't seen.
        state.seen.update((seen) => new Map(seen).set(creation.id, version));
        state.watching.set({ creation, playUrl: url, thenApprove });
      };
    }
    const draw = await refreshCreations(state, client, id);
    return () => {
      draw();
      say(state, creationRefusal(answer.error));
    };
  });
}

export function stopWatching(state: KidZonesState, id: ClassId, watching: Watching): void {
  state.watching.set(undefined);
  if (watching.thenApprove) approveCreation(state, id, watching.creation);
}

/** Plays it first, if the teacher hasn't yet. */
export function approveCreation(state: KidZonesState, id: ClassId, creation: ClassCreation): void {
  const version = state.seen.get().get(creation.id);
  if (version === undefined) return watchCreation(state, id, creation, true);
  const student = firstName(studentName(state, creation.studentId));
  const question = {
    title: `Approve ${creation.title}?`,
    message: `${student} gets a link to share it with family. Anyone with the link can play the JIG and see ${student}’s first name. It works for a year, and you can stop it at any time.`,
    confirmText: "Approve",
    cancelText: "Not now",
  };
  confirmThen(question, () => {
    // Seen again before another try, in case it changed.
    state.seen.update((seen) => new Map([...seen].filter(([jig]) => jig !== creation.id)));
    changeCreation(state, id, (client) => api.approveCreation(client, id, creation.id, version), `Approved. ${student} has a link to share now.`);
  });
}

export function stopSharing(state: KidZonesState, id: ClassId, creation: ClassCreation): void {
  const question = {
    title: `Stop sharing ${creation.title}?`,
    message: "The family link stops working straight away. If you approve the JIG again, it gets a new link.",
    confirmText: "Stop sharing",
    cancelText: STR_CANCEL,
  };
  confirmThen(question, () => changeCreation(state, id, (client) => api.stopSharing(client, id, creation.id), "The link is closed."));
}

export function deleteCreation(state: KidZonesState, id: ClassId, creation: ClassCreation): void {
  const question = {
    title: `Delete ${creation.title}?`,
    message: "It goes from the student’s page too, with its feedback and family link. This can’t be undone.",
    confirmText: "Delete",
    cancelText: STR_CANCEL,
  };
  confirmThen(question, () => changeCreation(state, id, (client) => api.deleteCreation(client, id, creation.id), "JIG deleted."));
}

export function sendFeedback(state: KidZonesState, id: ClassId, form: FeedbackForm): void {
  const sticker = form.sticker.get();
  const comment = validateFeedback(sticker, form.comment.get());
  if (comment === undefined) return form.error.set("Choose a sticker or write a comment first.");
  form.error.set(undefined);
  runRequest(state, async (client) => {
    const answer = await api.addFeedback(client, id, form.creation, { sticker, comment });
    // The window stays open with what the teacher typed.
    if (!answer.ok) return () => form.error.set(creationRefusal(answer.error));
    closeDialog(state);
    const draw = await refreshCreations(state, client, id);
    return () => {
      draw();
      say(state, `${firstName(form.student)} can see your feedback now.`);
    };
  });
}

export function deleteFeedback(state: KidZonesState, id: ClassId, creation: JigId, feedback: FeedbackId): void {
  const question = {
    title: "Delete this feedback?",
    message: "It goes from the student’s page too.",
    confirmText: "Delete",
    cancelText: STR_CANCEL,
  };
  confirmThen(question, () => changeCreation(state, id, (client) => api.deleteFeedback(client, id, creation, feedback), "Feedback deleted."));
}

/**
 * Legacy behavior: "copied" is said without waiting for the clipboard
 * (frontend/apps/crates/entry/classroom/src/kidzones/creations.rs:463-466, PB-Q-classroom-kidzones-17).
 */
export function copyFamilyLink(state: KidZonesState, token: string): void {
  writeText(familyUrl(token));
  say(state, "Link copied. Anyone who has it can play this JIG.");
}

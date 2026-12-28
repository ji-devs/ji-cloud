// The JIG that the AI Creator makes: an empty one, or one with every activity of the Alef-Bet Wheel or the Shoresh Wheel.
//
// Consumers: turns.ts, type-cards.tsx, widget.tsx, ../edit/ai-panel/state.ts. Cases: ../edit/ai-panel/ai-panel.test.tsx.
import type { Body, JigId, LiteModule } from "../../../../contract/index";
import { api } from "../../../../lib/api";
import { NEW_JIG } from "../../../../lib/asset";
import { refreshUser } from "../../../../lib/auth";
import { ALEF_BET_WHEEL_MODES, alefBetWheelBodyExt } from "../../../../lib/module-body/alef-bet-wheel";
import { SHORESH_WHEEL_MODES, shoreshWheelBodyExt } from "../../../../lib/module-body/shoresh-wheel";
import { callScreenshotService } from "../../../../lib/screenshot";
import { sideEffectStatusCode } from "../../../../lib/side-effect-status-code";
import { DEFAULT_THEME_ID } from "../../../../lib/themes";
import { dialogLimit } from "../../../../ui/paywall-dialog/paywall-dialog";
import { STR_UNAVAILABLE } from "../edit/assess-review/requests";
import { STR_JIG_LIMIT } from "./lines";
import { pushAi, pushUser, type AiCreatorState } from "./state";

/** A JIG that is made without the AI. */
export interface WheelJig {
  /** The card's title, and the new JIG's name. */
  readonly title: string;
  readonly bodies: () => readonly Body[];
}

/** From the sounds to the words. */
export const ALEF_BET_JIG: WheelJig = {
  title: "Alef-Bet Wheel",
  bodies: () => ALEF_BET_WHEEL_MODES.list.map((mode) => alefBetWheelBodyExt.asBody(alefBetWheelBodyExt.newWithModeAndTheme(mode, DEFAULT_THEME_ID))),
};
/** From looking at the verbs to making them. */
export const SHORESH_JIG: WheelJig = {
  title: "Shoresh Wheel",
  bodies: () => SHORESH_WHEEL_MODES.list.map((mode) => shoreshWheelBodyExt.asBody(shoreshWheelBodyExt.newWithModeAndTheme(mode, DEFAULT_THEME_ID))),
};

const STR_FAILED = "Something went wrong, and the JIG wasn't made. Please try again.";
const STR_DEBUG = "This page is for trying out the chat, so it makes no JIG.";

export type NewJig = { readonly id: JigId } | { readonly refusal: string };

/** Creates a JIG without activities, or says why there is none. A 401 or 403 leaves the page. */
export async function createNewJig(state: AiCreatorState, displayName = ""): Promise<NewJig> {
  const { result, status } = await api.withAuthStatus("jig.Create", {}, { ...NEW_JIG, displayName });
  if (result.ok) return { id: result.value.id };
  if (status === 402) {
    if (state.isShown) dialogLimit(STR_JIG_LIMIT);
    return { refusal: STR_JIG_LIMIT };
  }
  await sideEffectStatusCode(status);
  return { refusal: STR_UNAVAILABLE };
}

/** Says why there is no JIG, with the kinds of JIG to choose from again. */
export function refuse(state: AiCreatorState, refusal: string): void {
  pushAi(state, refusal, { kind: "TypeCards" });
}

/** One activity after the other, since each goes to the end of the JIG. False when one of them failed: then none is left. */
async function addWheels(jigId: JigId, bodies: readonly Body[]): Promise<boolean> {
  const added: LiteModule[] = [];
  for (const body of bodies) {
    const module = await api.withAuth("module.Create", {}, { jigId, body });
    if (!module.ok) {
      for (const { id } of added) await api.withAuth("module.Delete", { module_id: id }, { jigId });
      return false;
    }
    added.push(module.value);
  }
  for (const { id, kind } of added) void callScreenshotService({ jigId }, id, kind, "draft");
  return true;
}

/**
 * Makes a JIG with every activity of a wheel, in the chat's JIG if there is one. Then `made` opens its editor, where the
 * teacher can add others.
 */
export async function makeWheelJig(state: AiCreatorState, { title, bodies }: WheelJig): Promise<void> {
  if (state.pending.get()) return;
  pushUser(state, title);
  if (state.debug) return refuse(state, STR_DEBUG);
  state.pending.set(true);
  state.building.set(true);
  const jig: NewJig = state.jigId === null ? await createNewJig(state, title) : { id: state.jigId };
  const isMade = "id" in jig && (await addWheels(jig.id, bodies()));
  // Nothing half made stays behind, nor counts as one of the teacher's JIGs.
  if ("id" in jig && !isMade && state.jigId === null) await api.withAuth("jig.Delete", { jig_id: jig.id });
  if (isMade) {
    await refreshUser({ client: api });
    state.made.set(jig.id);
  }
  state.pending.set(false);
  state.building.set(false);
  if (!isMade) refuse(state, "id" in jig ? STR_FAILED : jig.refusal);
}

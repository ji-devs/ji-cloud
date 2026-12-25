// Whether the ways to the AI Creator show, and opening it (frontend/apps/crates/utils/src/ai_creator.rs).
//
// Owns: the answer of the API, asked for once per page load. On release the AI Creator is off. A 501 (no AI key) or a 404
// (an older API) hides it. A signed-out visitor sees it without a request: the first request of the AI Creator itself
// leads to the sign-in. Until the answer is there it is hidden.
// Consumers: home, the studio of pages/asset/edit. Cases: ai-creator.test.tsx.
import { api } from "../../lib/api";
import { getUser, isUserSet } from "../../lib/auth";
import { handleCrash } from "../../lib/crash";
import { REMOTE_TARGET } from "../../lib/env";
import { createMutable, type Mutable } from "../../lib/mutable";
import { canCreateJig } from "../../lib/paywall";
import { redirect } from "../../lib/routes";
import { dialogLimit } from "../paywall-dialog/paywall-dialog";

const STR_LIMIT = "Wanting to create more than 3 JIGs? Upgrade to Pro to create unlimited JIGs.";

let availability: Mutable<boolean> | undefined;

async function askApi(available: Mutable<boolean>): Promise<void> {
  const { status } = await api.withAuthStatus("ai_creator.Suggestions", {});
  available.set(status !== 404 && status !== 501);
}

/**
 * Whether the ways to the AI Creator show; the first call asks for it.
 * Legacy behavior: a signed-out visitor sees them also where the API has no AI key
 * (frontend/apps/crates/utils/src/ai_creator.rs:36-37, PB-Q-home-48).
 */
export function aiCreatorAvailable(): Mutable<boolean> {
  if (availability !== undefined) return availability;
  const available = createMutable(false);
  availability = available;
  if (REMOTE_TARGET === "release") return available;
  // spawn_local: it starts in a microtask.
  if (isUserSet()) void Promise.resolve().then(() => askApi(available)).then(undefined, handleCrash);
  else available.set(true);
  return available;
}

/** Opens the AI Creator, unless the plan's number of JIGs is reached. */
export function openAiCreator(): void {
  if (canCreateJig(getUser()?.total_jig_count ?? 0)) redirect({ Asset: { AiCreator: "Landing" } });
  else dialogLimit(STR_LIMIT);
}

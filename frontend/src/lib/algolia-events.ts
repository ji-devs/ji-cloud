// Algolia Insights events of the JIG player (frontend/apps/crates/utils/src/algolia_events.rs).
//
// Owns: the two events, sent from no page for students, and the signed-out visitor's token. External contract: the event names, the index names and
// the application id and public key of the Algolia account.
// Consumers: asset/play (JIG opened, JIG finished). Cases: algolia-events.test.ts.
import { STORAGE_KEY_UNAUTHENTICATED_TOKEN, unauthenticatedToken, type JigId } from "../contract/index";
import { rethrowIfCrash, unwrapOkJi } from "./crash";
import { REMOTE_TARGET } from "./env";
import { isStudentsPage } from "./init";
import { random } from "./random";
import { getUserId } from "./user";

const JIG_INDEX = REMOTE_TARGET === "release" ? "release_jig" : "sandbox_jig";

export const ALGOLIA_EVENTS_URL = "https://insights.algolia.io/1/events";

const ALGOLIA_HEADERS = {
  "X-Algolia-Api-Key": "367b0901cead031192bf06c10f03d5c4",
  "X-Algolia-Application-Id": "RCIA2LNKTS",
} as const;

/** Each step on the session storage is unwrap_ji'd (algolia_events.rs:50-55). */
function storageStep<T>(step: () => T): T {
  try {
    return step();
  } catch (error) {
    rethrowIfCrash(error);
    return unwrapOkJi<T, unknown>({ ok: false, error });
  }
}

function getUnauthenticatedId(): string {
  const stored = storageStep(() => sessionStorage.getItem(STORAGE_KEY_UNAUTHENTICATED_TOKEN));
  if (stored !== null) return stored;
  const token = unauthenticatedToken(random.idString());
  storageStep(() => sessionStorage.setItem(STORAGE_KEY_UNAUTHENTICATED_TOKEN, token));
  return token;
}

function sendEvent(eventType: string, eventName: string, jigId: JigId): void {
  const userId = getUserId();
  // serde_json's object writes its keys sorted.
  const event = {
    ...(userId === null ? {} : { authenticatedUserToken: userId }),
    eventName,
    eventType,
    index: JIG_INDEX,
    objectIDs: [jigId],
    userToken: userId ?? getUnauthenticatedId(),
  };
  // After the token, which is made on a page for students too (algolia_events.rs:17-20, 111-112).
  if (isStudentsPage()) return;
  void post(JSON.stringify({ events: [event] }));
}

async function post(body: string): Promise<void> {
  try {
    await fetch(ALGOLIA_EVENTS_URL, {
      method: "POST",
      headers: { ...ALGOLIA_HEADERS, "Content-Type": "application/json" },
      body,
    });
  } catch (error) {
    rethrowIfCrash(error);
    // .ok(): a failed event is dropped.
  }
}

/** viewed_jig. */
export function viewedJig(jigId: JigId): void {
  sendEvent("click", "JIG opened", jigId);
}

/** finished_jig. */
export function finishedJig(jigId: JigId): void {
  sendEvent("conversion", "JIG finished", jigId);
}

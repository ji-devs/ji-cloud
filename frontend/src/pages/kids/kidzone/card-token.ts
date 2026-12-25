// The secret in the address of a student's card (frontend/apps/crates/entry/kids/src/kidzone/actions.rs:34-46).
// External contract: "#card=<token>", which ui/kidzone/cards prints into the QR code of a card.
// Consumers: pages/kids/router. Cases: ../router.test.tsx.
import { rethrowIfCrash } from "../../../lib/crash";

const PREFIX = "#card=";

/** Takes the secret out of the address, so it isn't left in the address bar or history. The query goes too. */
export function takeCardToken(): string | null {
  const { hash, pathname } = window.location;
  if (!hash.startsWith(PREFIX)) return null;
  const token = hash.slice(PREFIX.length);
  try {
    window.history.replaceState(null, "", pathname);
  } catch (error) {
    rethrowIfCrash(error);
    return null;
  }
  return token === "" ? null : token;
}

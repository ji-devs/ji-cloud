// The pass that lets the player open a student's JIG (frontend/apps/crates/utils/src/jig_pass.rs).
//
// Owns: the page's one pass, taken out of the address before anything reports the address. It is kept in memory only.
// Also a pass read from, and written to, the address of another page.
// External contract: "#pass=<pass>" at the end of the player's address, which the API makes
// (backend/api, the student and class endpoints), and is_student=true, which the pages server reads.
// Consumers: lib/init (take), lib/api (the x-jig-pass header), pages/asset/play/jig (the module's frame),
// ui/kidzone (the pictures of students' JIGs).
// Cases: jig-pass.test.ts.
import { rethrowIfCrash } from "./crash";

const PREFIX = "#pass=";

let jigPass: string | undefined;

/** jig_pass::take: only the first pass is kept, but every one leaves the address. */
export function takeJigPass(): void {
  const { hash, pathname, search } = window.location;
  if (!hash.startsWith(PREFIX)) return;
  jigPass ??= hash.slice(PREFIX.length);
  try {
    window.history.replaceState(null, "", `${pathname}${search}`);
  } catch (error) {
    rethrowIfCrash(error);
    // `let _ =` (jig_pass.rs:34): the address then keeps the pass.
  }
}

/** jig_pass::get. */
export function getJigPass(): string | undefined {
  return jigPass;
}

/** jig_pass::from_address: the pass in a player's address from the API. */
export function jigPassFromAddress(address: string): string | undefined {
  const start = address.indexOf(PREFIX);
  return start === -1 ? undefined : address.slice(start + PREFIX.length);
}

/** jig_pass::add_to: hands this page's pass on to a page this one embeds, which is then for a student too. */
export function addJigPassTo(url: URL): void {
  if (jigPass !== undefined) addPassTo(url, jigPass);
}

/** jig_pass::add_pass_to: hands a pass on to a page this one embeds. */
export function addPassTo(url: URL, pass: string): void {
  url.searchParams.set("is_student", "true");
  url.hash = `${PREFIX}${pass}`;
}

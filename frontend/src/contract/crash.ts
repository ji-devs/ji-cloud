// The crash error classes and the catch guard, without any DOM: the lowest layer holds them so that every layer,
// including the contract's client and wire decoders, can let a crash pass.
//
// Owns: PanicError (a panic; in overlay mode the overlay is already up), UnwrapJiError (a release-target
// unwrap_ji/expect_ji failure) and rethrowIfCrash. lib/crash.ts re-exports them and owns what a panic does to the page.
// Consumers: every catch outside tests (check-source requires rethrowIfCrash as its first statement), the
// top-level boundary. Cases: lib/crash.test.ts.

/**
 * The Rust code stopped at a panic, so the caller never continues. In overlay mode the body was replaced before the
 * throw; in trap mode this error, uncaught or reported by the crash routing, is all there is (lib/crash plainPanic).
 */
export class PanicError extends Error {
  override name = "PanicError";
}

/**
 * What the release family throws: wasm-bindgen's throw_str, a plain JavaScript Error with the bare message
 * (frontend/apps/crates/utils/src/unwrap.rs:35-51). `name` stays "Error" so the console line equals the old one;
 * code tells it apart by `instanceof` only.
 */
export class UnwrapJiError extends Error {
  override name = "Error";
}

/**
 * The first statement of every `catch` and `.catch(` callback outside tests (enforced by check-source): a Rust
 * panic could not be caught, so code never resumes after one. Only the crash routing (lib/routed, the top-level
 * boundary) handles a crash. Rethrows PanicError and UnwrapJiError; returns for anything else.
 */
export function rethrowIfCrash(error: unknown): void {
  if (error instanceof PanicError || error instanceof UnwrapJiError) throw error;
}

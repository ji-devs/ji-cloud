// Values the build writes into every bundle (vite.config.ts `define`). Read them only through ./env.

/** The build target: JI_TARGET at build time, which replaces the old cargo features local, sandbox and release. */
declare const __JI_TARGET__: "local" | "sandbox" | "release";

/** What a plain panic does in this build: JI_PANIC at build time, or the target's default (vite.config.ts panicModeFor). */
declare const __JI_PANIC__: "overlay" | "trap";

/**
 * The root .env values injected into every target (frontend/apps/rollup.common.mjs getEnv),
 * with unset and empty values left out. Empty in unit tests.
 */
declare const __JI_INJECTED_ENV__: { readonly [key: string]: string };

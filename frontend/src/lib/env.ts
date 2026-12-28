// Build target and the hosts each target talks to.
//
// Owns: the remote target of this build, what a plain panic does in it, and the URL functions the frontend uses from
// shared/rust/src/config.rs (RemoteTarget), which stays authoritative: env.test.ts fails when a host here
// disagrees with it. Consumers: lib/api (API origin), media and upload URLs, iframe and screenshot URLs.
// Cases: covered by unit tests only (env.test.ts); every request case exercises apiUrl indirectly.

export type RemoteTarget = "local" | "sandbox" | "release";

/** The target this bundle was built for. */
export const REMOTE_TARGET: RemoteTarget = __JI_TARGET__;

export type PanicMode = "overlay" | "trap";

/**
 * What a plain panic does in this build (lib/crash plainPanic): `overlay` in a local build, `trap` in a sandbox or
 * release build, unless the build set JI_PANIC (vite.config.ts panicModeFor). `overlay` also stands for the old build
 * with debug_assertions: the Drag & Drop player leaves its red hit canvas then.
 */
export const PANIC_MODE: PanicMode = __JI_PANIC__;

/**
 * Whether the old `debug_log` cargo feature was on: it is part of the local and sandbox features
 * (frontend/apps/crates/utils/Cargo.toml:50-52) and makes a failed unwrap_ji/expect_ji a panic. What that panic
 * then does is PANIC_MODE.
 */
export function isDebugLog(target: RemoteTarget): boolean {
  return target === "local" || target === "sandbox";
}

/** A value of the root .env injected at build time; unset and empty both read as undefined (config.rs env_var). */
export type InjectedEnv = { readonly [key: string]: string };

export const INJECTED_ENV: InjectedEnv = __JI_INJECTED_ENV__;

export function envVar(env: InjectedEnv, key: string): string | undefined {
  const value = env[key];
  return value === undefined || value === "" ? undefined : value;
}

const LOCALHOST = "localhost";

// Each function mirrors the RemoteTarget method of the same name in shared/rust/src/config.rs.

export function apiUrl(target: RemoteTarget, env: InjectedEnv = INJECTED_ENV): string {
  switch (target) {
    case "local":
      return envVar(env, "LOCAL_API_URL") ?? `http://${LOCALHOST}:8080`;
    case "sandbox":
      return "https://api.sandbox.jigzi.org";
    case "release":
      return "https://api.jigzi.org";
  }
}

export function uploadsUrl(target: RemoteTarget, env: InjectedEnv = INJECTED_ENV): string {
  switch (target) {
    case "local":
      return envVar(env, "LOCAL_UPLOADS_URL") ?? `http://${LOCALHOST}:9000/test-bucket`;
    case "sandbox":
      return "https://uploads.sandbox.jigzi.org";
    case "release":
      return "https://uploads.jigzi.org";
  }
}

export function mediaUrl(target: RemoteTarget, env: InjectedEnv = INJECTED_ENV): string {
  switch (target) {
    case "local":
      return envVar(env, "LOCAL_MEDIA_URL") ?? `http://${LOCALHOST}:4102`;
    case "sandbox":
    case "release":
      return "https://media.jigzi.org";
  }
}

export function legacyUrl(target: RemoteTarget, env: InjectedEnv = INJECTED_ENV): string {
  switch (target) {
    case "local":
      return envVar(env, "LOCAL_LEGACY_URL") ?? `http://${LOCALHOST}:4106`;
    case "sandbox":
    case "release":
      return "https://legacy.jigzi.org";
  }
}

export function pagesUrl(target: RemoteTarget, env: InjectedEnv = INJECTED_ENV): string {
  switch (target) {
    case "local":
      return envVar(env, "LOCAL_FRONTEND_URL") ?? `http://${LOCALHOST}:4104`;
    case "sandbox":
      return "https://sandbox.jigzi.org";
    case "release":
      return "https://jigzi.org";
  }
}

/** The host of the bundles and of the static files. */
export function frontendUrl(target: RemoteTarget, env: InjectedEnv = INJECTED_ENV): string {
  switch (target) {
    case "local":
      return envVar(env, "LOCAL_FRONTEND_URL") ?? `http://${LOCALHOST}:4104`;
    case "sandbox":
      return "https://frontend.sandbox.jigzi.org";
    case "release":
      return "https://frontend.jigzi.org";
  }
}

/** A file of frontend/static (config.rs static_url). */
export function staticUrl(target: RemoteTarget, path: string, env: InjectedEnv = INJECTED_ENV): string {
  return `${frontendUrl(target, env)}/static/${path}`;
}

export function pagesUrlIframe(target: RemoteTarget, env: InjectedEnv = INJECTED_ENV): string {
  switch (target) {
    case "local":
      return envVar(env, "LOCAL_PAGES_URL_IFRAME") ?? `http://${LOCALHOST}:4104`;
    case "sandbox":
      return "https://sandbox.jigzi.org";
    case "release":
      return "https://jigzi.org";
  }
}

/** `route_path` is a full path as a route prints it (config.rs spa_iframe). */
export function spaIframe(target: RemoteTarget, routePath: string, env: InjectedEnv = INJECTED_ENV): string {
  return `${pagesUrlIframe(target, env)}${routePath}`;
}

export function cloudFunctionsUrl(target: RemoteTarget): string {
  switch (target) {
    case "local":
    case "sandbox":
      return "https://europe-west1-ji-cloud-developer-sandbox.cloudfunctions.net";
    case "release":
      return "https://europe-west1-ji-cloud.cloudfunctions.net";
  }
}

/**
 * Where the packages of Custom Activities play from: Fastly (backend/html-packages/cdn), or the function where that
 * isn't set up. Not a jigzi.org address, so that nothing in one can reach Jigzi's cookies.
 */
export function htmlPackagesUrl(target: RemoteTarget, env: InjectedEnv = INJECTED_ENV): string {
  const own = target === "local" ? envVar(env, "LOCAL_HTML_PACKAGES_URL") : undefined;
  if (own !== undefined) return own;
  return target === "release" ? `${cloudFunctionsUrl(target)}/html-package` : "https://jigzi-activities-sandbox.freetls.fastly.net";
}

export function screenshotUrl(target: RemoteTarget): string {
  switch (target) {
    case "local":
    case "sandbox":
      return `${cloudFunctionsUrl(target)}/queueScreenshotSandbox`;
    case "release":
      return `${cloudFunctionsUrl(target)}/queueScreenshotRelease`;
  }
}

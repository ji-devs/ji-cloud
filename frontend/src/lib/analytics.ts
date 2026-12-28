// Analytics events (frontend/apps/crates/utils/src/init/analytics).
//
// Owns: init (only with MIXPANEL_PROJECT_TOKEN in the build's environment) and event. An event before init, or in a
// build without a token, is dropped, as it was.
// External contract: event names and property names are read in Mixpanel; they are the callers' literals.
// The Mixpanel library comes from lib/init, so a test of a page does not load it. Consumers: lib/init, pages and the
// page header.
// Cases: analytics.test.ts.
import { envVar, INJECTED_ENV, REMOTE_TARGET, type InjectedEnv } from "./env";

export type AnalyticsProperties = { readonly [key: string]: string };

/** The two calls of mixpanel-browser the page makes (utils/src/init/analytics/mixpanel.rs:16-22). */
export interface AnalyticsProvider {
  init(token: string, config: { debug: boolean }): void;
  track(message: string, properties: AnalyticsProperties | undefined): void;
}

let library: AnalyticsProvider | undefined;
let active: AnalyticsProvider | undefined;

/** Supplies the library; before init. */
export function setAnalyticsProvider(provider: AnalyticsProvider | undefined): void {
  library = provider;
  active = undefined;
}

/** analytics::init: once, and only with a token. Debug mode only in the local build (mixpanel.rs:36). */
export function init(env: InjectedEnv = INJECTED_ENV): void {
  if (active !== undefined || library === undefined) return;
  const token = envVar(env, "MIXPANEL_PROJECT_TOKEN");
  if (token === undefined) return;
  library.init(token, { debug: REMOTE_TARGET === "local" });
  active = library;
}

/** analytics::event: does nothing before init. */
export function event(message: string, properties?: AnalyticsProperties): void {
  active?.track(message, properties);
}

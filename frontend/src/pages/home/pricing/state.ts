// The state of the pricing page (frontend/apps/crates/entry/home/src/pricing/{state,dom}.rs).
//
// Owns: the tab, the billing interval and the file with the discounts. Consumers: pricing. Cases: pricing.test.tsx.
import type { HomePricingRoute, Route } from "../../../contract/index";
import { createAsyncLoader, type AsyncLoader } from "../../../lib/async-loader";
import { rethrowIfCrash, unwrapJi } from "../../../lib/crash";
import { createMutable, type Mutable } from "../../../lib/mutable";
import { configCdnUrl } from "../../../lib/path";
import { pushState, routeToString } from "../../../lib/routes";
import { DEFAULT_PRICING_CONFIG, parsePricingConfig, type PricingConfig } from "./config";
import type { Interval, PlanPrice } from "./prices";

export interface PricingState {
  readonly route: Mutable<HomePricingRoute>;
  readonly config: Mutable<PricingConfig>;
  readonly interval: Mutable<Interval>;
  readonly loader: AsyncLoader;
}

export function createPricingState(route: HomePricingRoute): PricingState {
  return {
    route: createMutable(route),
    config: createMutable(DEFAULT_PRICING_CONFIG),
    interval: createMutable<Interval>("annually"),
    loader: createAsyncLoader(),
  };
}

/** undefined when the file cannot be loaded. An error page counts as the file, and fails when it is read. */
async function fetchText(url: string, signal: AbortSignal): Promise<string | undefined> {
  try {
    return await (await fetch(url, { signal })).text();
  } catch (error) {
    rethrowIfCrash(error);
    return undefined;
  }
}

/**
 * Loads the discounts. The time in the URL goes past every cache.
 * Legacy behavior: a file that cannot be loaded or read is a crash (pricing/dom.rs:28-33, PB-Q-home-26).
 */
export function loadConfig(state: PricingState): void {
  state.loader.load(async (run, _client, signal) => {
    const text = await run(fetchText(`${configCdnUrl("pricing.json")}?${Date.now()}`, signal));
    state.config.set(unwrapJi(parsePricingConfig(unwrapJi(text))));
  });
}

/** Shows a tab. The history gets an entry also for the tab that is open. */
export function chooseTab(state: PricingState, route: HomePricingRoute): void {
  state.route.set(route);
  pushState({ Home: { Pricing: route } });
}

/**
 * Where a trial of a plan starts. Legacy behavior: the code stands in the URL as it is
 * (frontend/apps/crates/utils/src/routes.rs:1021, PB-Q-home-30).
 */
export function trialHref(step: "Subscribe1" | "SchoolStart", { plan }: PlanPrice, promoCode: string): string {
  const code = promoCode === "" ? null : promoCode;
  const route: Route = step === "Subscribe1" ? { User: { Subscribe1: [plan, code] } } : { User: { SchoolStart: [plan, code] } };
  return routeToString(route);
}

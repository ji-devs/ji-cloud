// The state of the pricing page (frontend/apps/crates/entry/home/src/pricing/{state,dom}.rs).
//
// Owns: the tab, the billing interval and the file with the discounts. Consumers: pricing. Cases: pricing.test.tsx.
import type { HomePricingRoute, Route } from "../../../contract/index";
import { createAsyncLoader, type AsyncLoader } from "../../../lib/async-loader";
import { rethrowIfCrash } from "../../../lib/crash";
import { createMutable, type Mutable } from "../../../lib/mutable";
import { configCdnUrl } from "../../../lib/path";
import { pushState, routeToString } from "../../../lib/routes";
import { error } from "../../../ui/toasts/toasts";
import { DEFAULT_PRICING_CONFIG, parsePricingConfig, type PricingConfig } from "./config";
import type { Interval, PlanPrice } from "./prices";

/** Up to ten teachers. */
const DEFAULT_SCHOOL_LEVEL = 1;

/** What was chosen stays when Back or Forward makes the page anew. */
const chosen = { interval: createMutable<Interval>("annually"), schoolLevel: createMutable(DEFAULT_SCHOOL_LEVEL) };

export interface PricingState {
  readonly route: Mutable<HomePricingRoute>;
  readonly config: Mutable<PricingConfig>;
  /** The file has not come: a trial started now would lose the promotion code. */
  readonly configPending: Mutable<boolean>;
  readonly interval: Mutable<Interval>;
  /** Of SCHOOL_LEVELS. */
  readonly schoolLevel: Mutable<number>;
  readonly loader: AsyncLoader;
}

export function createPricingState(route: HomePricingRoute): PricingState {
  return {
    route: createMutable(route),
    config: createMutable(DEFAULT_PRICING_CONFIG),
    configPending: createMutable(true),
    ...chosen,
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

const STR_NO_DISCOUNTS = "The current discounts could not be loaded. Please reload the page to see them.";

/** Loads the discounts. The time in the URL goes past every cache. Without the file the full prices stay. */
export function loadConfig(state: PricingState): void {
  state.loader.load(async (run, _client, signal) => {
    const text = await run(fetchText(`${configCdnUrl("pricing.json")}?${Date.now()}`, signal));
    const config = text === undefined ? undefined : parsePricingConfig(text);
    if (config === undefined) error(STR_NO_DISCOUNTS);
    else state.config.set(config);
    state.configPending.set(false);
  });
}

/** Shows the other tab. */
export function chooseTab(state: PricingState, route: HomePricingRoute): void {
  if (state.route.get() === route) return;
  state.route.set(route);
  pushState({ Home: { Pricing: route } });
}

/** Where a trial of a plan starts. */
export function trialHref(step: "Subscribe1" | "SchoolStart", { plan }: PlanPrice, promoCode: string): string {
  const code = promoCode === "" ? null : promoCode;
  const route: Route = step === "Subscribe1" ? { User: { Subscribe1: [plan, code] } } : { User: { SchoolStart: [plan, code] } };
  return routeToString(route);
}

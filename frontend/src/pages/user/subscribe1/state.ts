// The first subscribe step's state (frontend/apps/crates/entry/user/src/subscribe1/state.rs).
import type { PlanType, RoutePlanType } from "../../../contract/index";
import { createAsyncLoader, type AsyncLoader } from "../../../lib/async-loader";
import { createMutable, type Mutable } from "../../../lib/mutable";
import { ROUTE_PLAN_TYPE_TO_PLAN_TYPE } from "../../../lib/billing";
import type { Stripe } from "./stripe";

export interface Subscribe1State {
  readonly routePlanType: RoutePlanType;
  readonly planType: PlanType;
  /** One loader for the setup intent, Stripe's form and the submit: each cancels the one before. */
  readonly loader: AsyncLoader;
  /** Of the setup intent; with it the form and the buttons show. */
  readonly clientSecret: Mutable<string | null>;
  /** Null until its form shows. */
  readonly stripe: Mutable<Stripe | null>;
  readonly isStripeBlocked: Mutable<boolean>;
  readonly promo: Mutable<string | null>;
}

export function createSubscribe1State(routePlanType: RoutePlanType, promo: string | null): Subscribe1State {
  return {
    routePlanType,
    planType: ROUTE_PLAN_TYPE_TO_PLAN_TYPE[routePlanType],
    loader: createAsyncLoader(),
    clientSecret: createMutable<string | null>(null),
    stripe: createMutable<Stripe | null>(null),
    isStripeBlocked: createMutable(false),
    promo: createMutable(promo),
  };
}

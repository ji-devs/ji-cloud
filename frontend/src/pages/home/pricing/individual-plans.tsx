// The plans for one person: free, Basic and Pro (frontend/apps/crates/entry/home/src/pricing/dom.rs, render_individual).
//
// Consumers: pricing. Cases: pricing.test.tsx.
import type { JSX } from "@solidjs/web";
import { onWindowCapture } from "../../../lib/listen";
import { createMutable } from "../../../lib/mutable";
import { onClickGoTo } from "../../../lib/routes";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { BASIC, PRO, type PlanPrice } from "./prices";
import { PricingMessage } from "./pricing-message";
import { PricingTable } from "./pricing-table";
import { trialHref, type PricingState } from "./state";

const STR_START_TRIAL_SHORT = "Start trial";
const STR_START_TRIAL = "Start 7-day trial";
const STR_LEARN_MORE = "Learn more";
const DESKTOP_PX = 1024;

const isWide = (): boolean => window.innerWidth >= DESKTOP_PX;

export interface IndividualPlansProps {
  /** Read once. */
  state: PricingState;
}

export function IndividualPlans(props: IndividualPlansProps): JSX.Element {
  const { config, configPending, interval } = props.state;
  const wide = createMutable(isWide());
  onWindowCapture("resize", () => wide.set(isWide()));
  // Read in the href, so that another interval or the prices file changes the link and does not make a new one.
  const trial = (slot: string, plan: () => PlanPrice, promoCode: () => string): JSX.Element => (
    <ButtonRect kind="filled" color="blue" disabled={configPending.signal()} href={trialHref("Subscribe1", plan(), promoCode())} host={{ "data-slot": slot }}>
      {wide.signal() ? STR_START_TRIAL : STR_START_TRIAL_SHORT}
    </ButtonRect>
  );
  return (
    <PricingTable
      kind="individuals"
      prices={{
        interval: interval.signal(),
        basic: BASIC[interval.signal()].price,
        pro: PRO[interval.signal()].price,
        discountBasic: config.signal().discountBasic,
        discountPro: config.signal().discountPro,
      }}
      message={
        <PricingMessage
          color={config.signal().bubbleColor}
          title={config.signal().bubbleTitle}
          message={config.signal().bubbleMessage}
          host={{ "data-slot": "pricing-message" }}
        />
      }
      basicAction={trial("basic-action", () => BASIC[interval.signal()], () => config.signal().promoCodeBasic)}
      proAction={trial("pro-action", () => PRO[interval.signal()], () => config.signal().promoCodePro)}
      learnMoreBasic={
        <ButtonRect kind="text" color="blue" host={{ "data-slot": "learn-more-basic", ref: onClickGoTo({ Home: { Plan: "Basic" } }) }}>
          {STR_LEARN_MORE}
        </ButtonRect>
      }
      learnMorePro={
        <ButtonRect kind="text" color="blue" host={{ "data-slot": "learn-more-pro", ref: onClickGoTo({ Home: { Plan: "Pro" } }) }}>
          {STR_LEARN_MORE}
        </ButtonRect>
      }
    />
  );
}

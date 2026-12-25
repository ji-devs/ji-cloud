// The plans for a school, by its number of teachers (frontend/apps/crates/entry/home/src/pricing/dom.rs, render_school).
//
// Consumers: pricing. Cases: pricing.test.tsx.
import type { JSX } from "@solidjs/web";
import { index } from "../../../lib/crash";
import { createMutable } from "../../../lib/mutable";
import { onClickGoTo } from "../../../lib/routes";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { INTERVAL_NAME, SCHOOL_LEVELS, type PlanPrice } from "./prices";
import { PricingMessage } from "./pricing-message";
import { PricingSchoolPricing } from "./pricing-school-pricing";
import { PricingTable } from "./pricing-table";
import { trialHref, type PricingState } from "./state";

const STR_START_TRIAL = "Start 14-day trial";
const STR_LEARN_MORE = "Learn more";
/** Up to ten teachers. */
const DEFAULT_LEVEL = 1;

export interface SchoolPlansProps {
  /** Read once. */
  state: PricingState;
}

export function SchoolPlans(props: SchoolPlansProps): JSX.Element {
  const { config, configPending, interval } = props.state;
  const level = createMutable(DEFAULT_LEVEL);
  const plan = (): PlanPrice => index(SCHOOL_LEVELS, level.signal())[interval.signal()];
  return (
    <PricingTable
      kind="schools"
      schoolHead={
        <div data-slot="school-head">
          <PricingMessage color={config.signal().bubbleColor} title={config.signal().bubbleTitle} message={config.signal().bubbleMessage} />
          <PricingSchoolPricing
            selectedIndex={level.signal()}
            price={plan().price}
            discount={config.signal().discountSchool}
            interval={INTERVAL_NAME[interval.signal()]}
            onSelect={(at) => level.set(at)}
            startButton={
              <ButtonRect
                kind="filled"
                color="blue"
                disabled={configPending.signal()}
                href={trialHref("SchoolStart", plan(), config.signal().promoCodeSchool)}
                host={{ "data-slot": "start-button" }}
              >
                {STR_START_TRIAL}
              </ButtonRect>
            }
          />
        </div>
      }
      learnMoreSchool={
        <ButtonRect kind="text" color="blue" host={{ "data-slot": "learn-more-school", ref: onClickGoTo({ Home: { Plan: "School" } }) }}>
          {STR_LEARN_MORE}
        </ButtonRect>
      }
    />
  );
}

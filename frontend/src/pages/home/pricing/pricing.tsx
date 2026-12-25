// The prices of the plans, for individuals and for schools (frontend/apps/crates/entry/home/src/pricing/dom.rs).
//
// Consumers: pages/home/router. Cases: pricing.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { HomePricingRoute } from "../../../contract/index";
import { onCapture } from "../../../lib/listen";
import { emitted, routedMemo, routedOnCleanup } from "../../../lib/routed";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { PageFooter } from "../../../ui/page-footer/page-footer";
import { PageHeader } from "../../../ui/page-header/page-header";
import { IndividualPlans } from "./individual-plans";
import { PricingBanner } from "./pricing-banner";
import { PricingFaq } from "./pricing-faq";
import { PricingToggle } from "./pricing-toggle";
import { SchoolPlans } from "./school-plans";
import { chooseTab, createPricingState, loadConfig } from "./state";

const STR_QUESTIONS = "Questions?";
const TABS: readonly { readonly route: HomePricingRoute; readonly label: string }[] = [
  { route: "Individual", label: "Individual" },
  { route: "Schools", label: "School" },
];

export interface PricingProps {
  /** The tab to start on. Read once. */
  route: HomePricingRoute;
}

export function Pricing(props: PricingProps): JSX.Element {
  const state = createPricingState(props.route);
  let questions: Element | undefined;
  loadConfig(state);
  routedOnCleanup(() => state.loader.cancel());
  // Boxed: a click on the other tab makes the prices anew; the number of teachers and the interval stay.
  const tab = routedMemo(() => ({ route: state.route.signal() }));
  return (
    <div>
      <PageHeader />
      <PricingBanner>
        <For each={TABS}>
          {({ route, label }) => (
            <button data-slot="tab" data-active={state.route.signal() === route ? "" : undefined} ref={onCapture("click", () => chooseTab(state, route))}>
              {label}
            </button>
          )}
        </For>
      </PricingBanner>
      <Show when={emitted(tab)} keyed>
        {({ route }) => (
          <>
            <PricingToggle value={state.interval.signal()} onChange={(interval) => state.interval.set(interval)} />
            {route === "Individual" ? <IndividualPlans state={state} /> : <SchoolPlans state={state} />}
          </>
        )}
      </Show>
      <PricingFaq host={{ id: "faq", ref: (element) => { questions = element; } }} />
      <ButtonRect
        kind="outline"
        color="blue"
        host={{
          onClick: () => questions?.scrollIntoView({ behavior: "smooth" }),
          style: { position: "fixed", right: "16px", "background-color": "#ffffff", "z-index": "10000", bottom: "16px" },
        }}
      >
        {STR_QUESTIONS}
      </ButtonRect>
      <PageFooter />
    </div>
  );
}

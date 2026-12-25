// The first subscribe step: the plan's trial, Stripe's payment form and a promo code
// (frontend/apps/crates/entry/user/src/subscribe1/dom.rs).
//
// Consumers: pages/user/router.tsx. Cases: subscribe1.test.tsx.
// The unreachable popup for paying by check has no counterpart here (its button is commented
// out, subscribe1/dom.rs:130-138, PB-Q-user-account-46), nor have the rules of the unused class "inputs"
// (PB-Q-user-account-56).
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { RoutePlanType } from "../../../contract/index";
import { getUser } from "../../../lib/auth";
import { onCapture } from "../../../lib/listen";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { confirm } from "../../../ui/confirm/confirm";
import { FaIcon } from "../../../ui/fa-icon/fa-icon";
import { AuthPage } from "../auth-page";
import { Gap } from "../gap";
import { INDIVIDUAL_TRIAL_PERIOD, isIndividualPlan, planOf, SCHOOL_TRIAL_PERIOD } from "../plans";
import { trim } from "../../../lib/trim";
import { addLater, mountStripe, startIntent, submit } from "./actions";
import { createSubscribe1State, type Subscribe1State } from "./state";
import styles from "./subscribe1.module.css";

const STR_WELCOME_BACK = "Welcome back to Jigzi!";
const STR_RETURNING_DISCOUNT = "As a returning subscriber you still get our 20% new user intro discount.";
const STR_REMINDER = "Get a reminder 24 hours before your trial ends.";
const STR_PAYMENT_METHOD = "Payment method";
const STR_NO_STRIPE = "The payment form could not be loaded. Turn off any ad blocker for this page, then reload it.";
const STR_PROMO_CODE = "Promo code";
const STR_ADD_LATER = "Add later";
const STR_START_SUBSCRIPTION = "Start subscription";
const STR_START_TRIAL = "Start free trial";
const STR_CONFIRM_MESSAGE =
  "The free trial offer has already been redeemed for this account. By clicking 'Confirm' your subscription will begin and payment will be taken immediately.";
const STR_CONFIRM = "Confirm";
const STR_CANCEL = "Cancel";

export interface Subscribe1PageProps {
  /** Both read once. */
  readonly planType: RoutePlanType;
  readonly promo: string | null;
}

export function Subscribe1Page(props: Subscribe1PageProps): JSX.Element {
  const state = createSubscribe1State(props.planType, props.promo);
  // Legacy behavior: signed out, the page shows the trial's texts while it leaves for the login page
  // (subscribe1/actions.rs:32-34, PB-Q-user-account-47).
  const isReturning = getUser()?.account_summary?.subscription_status != null;
  startIntent(state);

  const name = planOf(state.planType).displayName;
  const days = isIndividualPlan(state.planType) ? INDIVIDUAL_TRIAL_PERIOD : SCHOOL_TRIAL_PERIOD;
  return (
    <div data-component="Subscribe1">
      <AuthPage img="entry/user/side/main.webp">
        <main class={styles["main"]}>
          <h1 class={styles["title"]}>{isReturning ? `Jigzi ${name}` : `Try Jigzi ${name} FREE for ${days} days`}</h1>
          <ListItem text={isReturning ? STR_WELCOME_BACK : `Get a ${days} day trial, cancel any time.`} />
          <ListItem text={isReturning ? STR_RETURNING_DISCOUNT : STR_REMINDER} />
          <Gap size={30} />
          <h2 class={styles["heading"]}>{STR_PAYMENT_METHOD}</h2>
          <Show when={state.clientSecret.signal()} keyed>
            {(secret) => <div data-testid="subscribe1.paymentForm" ref={(element) => mountStripe(state, element, secret)} />}
          </Show>
          <Show when={state.isStripeBlocked.signal()}>
            <p class={styles["blocked"]} role="alert">{STR_NO_STRIPE}</p>
          </Show>
          <PromoCode state={state} />
          <Gap size={48} />
          <Show when={state.clientSecret.signal()} keyed>
            {(_secret) => <Actions state={state} isReturning={isReturning} />}
          </Show>
        </main>
      </AuthPage>
    </div>
  );
}

function ListItem(props: { readonly text: string }): JSX.Element {
  return (
    <p class={styles["listItem"]}>
      <FaIcon icon="fa-solid fa-check" host={{ class: styles["check"] }} />
      {props.text}
    </p>
  );
}

function PromoCode(props: { readonly state: Subscribe1State }): JSX.Element {
  const { promo } = props.state;
  const read = (element: HTMLInputElement): void => promo.set(trim(element.value) === "" ? null : element.value);
  return (
    <div>
      {/* The label names no field. */}
      <label class={styles["promoLabel"]} for="">
        {STR_PROMO_CODE}
      </label>
      <input
        class={styles["promoInput"]}
        value={promo.signal() ?? ""}
        form=""
        data-shadow
        data-testid="subscribe1.promo"
        ref={(element) => onCapture("input", () => read(element))(element)}
      />
    </div>
  );
}

function Actions(props: { readonly state: Subscribe1State; readonly isReturning: boolean }): JSX.Element {
  const { state, isReturning } = props;
  const start = async (): Promise<void> => {
    if (isReturning) {
      const isConfirmed = await confirm({ title: STR_WELCOME_BACK, message: STR_CONFIRM_MESSAGE, confirmText: STR_CONFIRM, cancelText: STR_CANCEL, confirmColor: "blue" });
      if (!isConfirmed) return;
    }
    submit(state);
  };
  return (
    <div class={styles["actions"]}>
      <Show when={!isIndividualPlan(state.planType)}>
        <ButtonRect kind="text" color="red" host={{ ref: onCapture("click", () => addLater(state)) }}>
          {STR_ADD_LATER}
        </ButtonRect>
      </Show>
      <ButtonRect kind="filled" color="red" size="large" disabled={state.stripe.signal() === null} host={{ ref: onCapture("click", () => void start()) }}>
        {isReturning ? STR_START_SUBSCRIPTION : STR_START_TRIAL}
      </ButtonRect>
    </div>
  );
}

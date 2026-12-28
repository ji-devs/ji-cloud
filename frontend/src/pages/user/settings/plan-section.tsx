// The settings' section about the plan: what it is, what it costs, when it renews and how to change it
// (settings/dom/plan_info.rs; its frame: elements/src/entry/user/profile/landing.ts:399-452).
//
// Consumers: user-profile. Cases: settings.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { PaymentMethodType, UserAccountSummary } from "../../../contract/index";
import { planTypeSignal } from "../../../lib/auth";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { ImgUi } from "../../../ui/img-ui/img-ui";
import { PillClose } from "../../../ui/pill-close/pill-close";
import { planOf } from "../plans";
import { PlanActions } from "./plan-actions";
import { paymentMethodLook, planDate, priceString, renewalLabel } from "./plan-text";
import type { PlanInfo, SettingsState } from "./state";
import styles from "./user-profile.module.css";

const STR_PLAN = "Plan";
const STR_PRICE = "Price";
const STR_PAYMENT_METHOD = "Payment method";
const STR_PAUSED = "Paused";
const STR_MANAGE_PLAN = "Manage my plan";
const STR_MANAGE_NOTE =
  "Use the 'Manage my plan' button to update credit card details, view your invoice history, or cancel your plan. To make changes to your plan, use the buttons below.";
const STR_NO_PAYMENT_METHOD = "-";
const STR_CARD_DOTS = "••••";

/**
 * All of it, for an individual and for a school's admin. The name and the price's interval follow the user's plan type,
 * the rest the account.
 */
export function FullPlan(props: { readonly state: SettingsState }): JSX.Element {
  const { state } = props;
  const planType = planTypeSignal();
  const planName = (): string => {
    const now = planType();
    return now === null ? "" : planOf(now).displayName;
  };
  const price = (plan: PlanInfo): string => {
    const now = planType();
    return now === null ? "" : priceString(plan, planOf(now).interval);
  };
  return (
    <>
      <PlanLabel name={STR_PLAN}>
        <Show when={state.planInfo.signal()} keyed>
          {(plan) => <PlanType name={planName()} isPaused={plan.status === "Paused"} />}
        </Show>
      </PlanLabel>
      <PlanLabel name={STR_PRICE}>
        <Show when={state.planInfo.signal()} keyed>
          {(plan) => <p data-slot="plan-price">{price(plan)}</p>}
        </Show>
      </PlanLabel>
      <PlanLabel
        name={
          <Show when={state.planInfo.signal()} keyed>
            {(plan) => <p data-slot="plan-renewal-label">{renewalLabel(plan)}</p>}
          </Show>
        }
      >
        <Show when={state.planInfo.signal()} keyed>
          {(plan) => <p data-slot="plan-renews-on">{planDate(plan.currentPeriodEnd)}</p>}
        </Show>
      </PlanLabel>
      <PlanLabel name={STR_PAYMENT_METHOD}>
        <Show when={state.planInfo.signal()} keyed>
          {(plan) => <PaymentMethod method={plan.paymentMethodType} />}
        </Show>
      </PlanLabel>
      <Show when={state.planInfo.signal()} keyed>
        {(_plan) => (
          <div data-slot="portal-link">
            <Show when={state.portalLink.signal()} keyed>
              {(link) => (
                <ButtonRect href={link} target="_blank" host={{ style: { width: "210px" } }}>
                  {STR_MANAGE_PLAN}
                </ButtonRect>
              )}
            </Show>
          </div>
        )}
      </Show>
      <label class={[styles["label"], styles["tagsLabel"]]} for="">
        <span style={{ "grid-column": "1/3" }}>{STR_MANAGE_NOTE}</span>
      </label>
      <Show when={state.planInfo.signal()} keyed>
        {(plan) => (
          <div data-slot="change-to-annual">
            <PlanActions state={state} plan={plan} />
          </div>
        )}
      </Show>
    </>
  );
}

/** Just the name, for a teacher of a school; from the user as the page found it. */
export function PartialPlan(props: { readonly account: UserAccountSummary }): JSX.Element {
  const { account } = props;
  return (
    <PlanLabel name={STR_PLAN}>
      <Show when={account.plan_type}>
        {(planType) => <PlanType name={planOf(planType()).displayName} isPaused={account.subscription_status === "Paused"} />}
      </Show>
    </PlanLabel>
  );
}

function PlanLabel(props: { readonly name: JSX.Element; readonly children: JSX.Element }): JSX.Element {
  return (
    <label class={[styles["label"], styles["tagsLabel"]]} for="">
      <span class={styles["key"]}>{props.name}</span>
      <div class={styles["value"]}>{props.children}</div>
    </label>
  );
}

function PlanType(props: { readonly name: string; readonly isPaused: boolean }): JSX.Element {
  return (
    <div data-slot="plan-type" style={{ display: "flex" }}>
      <p>{props.name}</p>
      <Show when={props.isPaused}>
        <span style={{ "align-self": "center", "margin-left": "10rem" }}>
          <PillClose label={STR_PAUSED} host={{ "data-testid": "settings.pausedPill" }} />
        </span>
      </Show>
    </div>
  );
}

function PaymentMethod(props: { readonly method: PaymentMethodType | null }): JSX.Element {
  const { method } = props;
  if (method === null) {
    return (
      <div data-slot="plan-payment-method">
        <span>{STR_NO_PAYMENT_METHOD}</span>
      </div>
    );
  }
  const look = paymentMethodLook(method);
  return (
    <div data-slot="plan-payment-method">
      {"icon" in look ? <ImgUi path={look.icon} host={{ style: { height: "22px" } }} /> : <span>{look.name}</span>}
      {typeof method === "object" ? <span>{`${STR_CARD_DOTS}${method.Card.last4}`}</span> : null}
    </div>
  );
}

// The buttons that change the plan (settings/dom/plan_info.rs:136-383): to annual billing, to a larger plan, pause and
// resume. Each asks first.
//
// Consumers: plan-section. Cases: settings.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { BillingInterval, PlanType } from "../../../contract/index";
import { planTypeSignal } from "../../../lib/auth";
import { onCapture } from "../../../lib/listen";
import { createMutable } from "../../../lib/mutable";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { confirm } from "../../../ui/confirm/confirm";
import { InputSelect } from "../../../ui/input-select/input-select";
import { InputSelectOption } from "../../../ui/input-select-option/input-select-option";
import { basicToPro, isIndividualPlan, monthlyToAnnual, planOf, schoolUpgrades } from "../plans";
import { changeTo, setPaused } from "./actions";
import { discountedPrice, intervalWord } from "./plan-text";
import type { PlanInfo, SettingsState } from "./state";

const STR_TO_ANNUAL = "Switch to Annual Billing";
const STR_TO_PRO = "Switch to the Pro plan";
const STR_UPGRADE_TO = "Upgrade to";
const STR_CONFIRM = "Confirm";
const STR_CANCEL = "Cancel";
const STR_PAUSE = "Pause subscription";
const STR_PAUSE_MESSAGE =
  "Are you sure you want to pause your subscription? No further payment will be taken until you choose to unpause your plan and have full access again.";
const STR_PAUSE_CONFIRM = "Pause";
const STR_RESUME = "Resume subscription";
const STR_RESUME_MESSAGE = "Are you sure you want to resume your subscription?";
const STR_RESUME_CONFIRM = "Resume";
const STR_REMINDER = "A renewal reminder will be sent 30 days before the end of your subscription.";
const STR_PAUSE_ANY_TIME = "You can pause your subscription or cancel at any time.";

export interface PlanActionsProps {
  readonly state: SettingsState;
  /** Read once: a new plan builds new buttons. */
  readonly plan: PlanInfo;
}

export function PlanActions(props: PlanActionsProps): JSX.Element {
  const { state, plan } = props;
  const planType = planTypeSignal();
  const isActive = plan.status === "Active";
  const isPaused = plan.status === "Paused";
  const monthly = (): PlanType | null => {
    const now = planType();
    return isActive && now !== null && planOf(now).interval === "Monthly" ? now : null;
  };
  const activePlan = (): PlanType | null => (isActive ? planType() : null);
  // Without a plan type it shows too (plan_info.rs:324-328).
  // Legacy behavior: a paused annual plan or trial has no button to resume it (plan_info.rs:320-331, PB-Q-user-account-57).
  const canPause = (): boolean => {
    const now = planType();
    return !plan.isTrial && (isActive || isPaused) && (now === null || planOf(now).interval === "Monthly");
  };
  return (
    <>
      <Show when={monthly()} keyed>
        {(now) => <ActionButton text={STR_TO_ANNUAL} onClick={() => void switchToAnnual(state, plan, now)} />}
      </Show>
      <Show when={activePlan()} keyed>
        {(now) => <Upgrade state={state} plan={plan} planType={now} />}
      </Show>
      <Show when={canPause()}>
        <ActionButton text={isPaused ? STR_RESUME : STR_PAUSE} onClick={() => void togglePaused(state, isPaused)} />
      </Show>
    </>
  );
}

/**
 * Legacy behavior: the old markup sets `type`, which the button does not have, so its look is the default one
 * (plan_info.rs:150, PB-Q-user-account-22).
 */
function ActionButton(props: { readonly text: string; readonly onClick: () => void }): JSX.Element {
  return (
    <ButtonRect color="blue" host={{ style: { width: "210px" }, ref: onCapture("click", () => props.onClick()) }}>
      {props.text}
    </ButtonRect>
  );
}

/** Basic to Pro for an individual, a list of the larger plans for a school that is not on the largest. */
function Upgrade(props: { readonly state: SettingsState; readonly plan: PlanInfo; readonly planType: PlanType }): JSX.Element {
  const { state, plan, planType } = props;
  const pro = basicToPro(planType);
  if (pro !== undefined) return <ActionButton text={`Switch to Pro ${planOf(planType).interval}`} onClick={() => void upgradeTo(state, plan, pro, STR_TO_PRO)} />;
  if (isIndividualPlan(planType) || planOf(planType).schoolLevel === 5) return null;
  return <SchoolUpgrade state={state} plan={plan} planType={planType} />;
}

function SchoolUpgrade(props: { readonly state: SettingsState; readonly plan: PlanInfo; readonly planType: PlanType }): JSX.Element {
  const { state, plan, planType } = props;
  const chosen = createMutable<PlanType | null>(null);
  const choose = async (upgrade: PlanType): Promise<void> => {
    chosen.set(upgrade);
    // After a failed change the list keeps showing the plan that was not taken (plan_info.rs:284-289).
    if (!(await upgradeTo(state, plan, upgrade, `Upgrade to ${planOf(upgrade).userDisplayName}`))) chosen.set(null);
  };
  const shownValue = (): string => {
    const now = chosen.signal();
    return now === null ? "" : planOf(now).userDisplayName;
  };
  return (
    <InputSelect label={STR_UPGRADE_TO} multiple={false} value={shownValue()} host={{ style: { "min-width": "200rem" }, "data-testid": "settings.upgradeSelect" }}>
      <For each={schoolUpgrades(planType)}>
        {(upgrade) => (
          <InputSelectOption
            selected={chosen.signal() === upgrade}
            onSelected={({ selected }) => {
              if (selected) void choose(upgrade);
            }}
          >
            {planOf(upgrade).userDisplayName}
          </InputSelectOption>
        )}
      </For>
    </InputSelect>
  );
}

const chargeMessage = (price: string, interval: BillingInterval): string =>
  `You will be charged ${price} per ${intervalWord(interval)}. ${interval === "Monthly" ? STR_PAUSE_ANY_TIME : STR_REMINDER}`;

async function askAndChange(state: SettingsState, plan: PlanInfo, to: PlanType, title: string): Promise<boolean> {
  const message = chargeMessage(discountedPrice(to, plan), planOf(to).interval);
  const isConfirmed = await confirm({ title, message, confirmText: STR_CONFIRM, cancelText: STR_CANCEL });
  if (isConfirmed) changeTo(state, to);
  return isConfirmed;
}

const switchToAnnual = (state: SettingsState, plan: PlanInfo, now: PlanType): Promise<boolean> => askAndChange(state, plan, monthlyToAnnual(now), STR_TO_ANNUAL);

const upgradeTo = askAndChange;

async function togglePaused(state: SettingsState, isPaused: boolean): Promise<void> {
  const isConfirmed = await confirm(
    isPaused
      ? { title: STR_RESUME, message: STR_RESUME_MESSAGE, confirmText: STR_RESUME_CONFIRM, cancelText: STR_CANCEL }
      : { title: STR_PAUSE, message: STR_PAUSE_MESSAGE, confirmText: STR_PAUSE_CONFIRM, cancelText: STR_CANCEL },
  );
  if (isConfirmed) setPaused(state, !isPaused);
}

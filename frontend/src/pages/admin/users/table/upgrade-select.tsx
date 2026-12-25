// The larger plans a user's plan can be changed to.
//
// Consumers: user-row. Cases: ../users.test.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import { onCapture } from "../../../../lib/listen";
import { planName } from "../../../../ui/payment-toasts/plan-names";
import { ask } from "../../ask";
import type { EditableUser } from "../editable-user";
import type { UsersState } from "../state";
import { planTypeFromText, upgradesFrom } from "../upgrades";
import { upgradePlan } from "./actions";

const STR_LABEL = "Subscription change";
const STR_UPGRADE = { title: "Upgrade plan", message: "Are you sure you want to upgrade the plan?", confirmText: "Yes", cancelText: "Cancel" };
const STR_NOT_ACTIVE = "Only for active plans";
const STR_HIGHEST = "Highest plan";

export interface UpgradeSelectProps {
  state: UsersState;
  user: EditableUser;
}

/** Nothing for a user without a plan. */
export function UpgradeSelect(props: UpgradeSelectProps): JSX.Element {
  const { state, user } = props;
  let select: HTMLSelectElement | undefined;
  const showNone = (): void => {
    if (select !== undefined) select.value = "";
  };
  const choose = (): void => {
    const plan = planTypeFromText(select?.value ?? "");
    if (plan === undefined) return;
    ask(STR_UPGRADE, (isConfirmed) => {
      if (isConfirmed) upgradePlan(state, user, plan, showNone);
      else showNone();
    });
  };
  if (user.planType === null) return undefined;
  if (!user.isPlanActive) return STR_NOT_ACTIVE;
  const upgrades = upgradesFrom(user.planType);
  if (upgrades.length === 0) return STR_HIGHEST;
  return (
    <select aria-label={STR_LABEL} ref={[(element: HTMLSelectElement) => { select = element; }, onCapture("change", choose)]}>
      <option value="" selected />
      <For each={upgrades}>{(plan) => <option value={plan.text}>{planName(plan.type)}</option>}</For>
    </select>
  );
}

// The larger plans a user's plan can be changed to (frontend/apps/crates/entry/admin/src/users/table/dom.rs:313-360).
//
// Consumers: user-row. Cases: ../users.test.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import type { PlanType } from "../../../../contract/index";
import { unwrapJi } from "../../../../lib/crash";
import { onCapture } from "../../../../lib/listen";
import { createMutable } from "../../../../lib/mutable";
import { planName } from "../../../../ui/payment-toasts/plan-names";
import type { EditableUser } from "../editable-user";
import { planTypeFromText, upgradesFrom } from "../upgrades";
import { upgradePlan } from "./actions";
import { ask } from "./ask";
import type { UsersTableState } from "./state";

const STR_UPGRADE = { title: "Upgrade plan", message: "Are you sure you want to upgrade the plan?", confirmText: "Yes", cancelText: "Cancel" };

export interface UpgradeSelectProps {
  table: UsersTableState;
  user: EditableUser;
}

/** Nothing for a user without an active plan, or with the largest one. */
export function UpgradeSelect(props: UpgradeSelectProps): JSX.Element {
  const { table, user } = props;
  const upgrades = user.planType === null ? [] : upgradesFrom(user.planType);
  const chosen = createMutable<PlanType | null>(null);
  let select: HTMLSelectElement | undefined;
  const choose = (): void => {
    // Legacy behavior: the empty choice is a crash, and the select works on after it (users/table/dom.rs:337-341, PB-Q-admin-people-18).
    const plan = unwrapJi(planTypeFromText(select?.value ?? ""));
    chosen.set(plan);
    ask(STR_UPGRADE, (isConfirmed) => {
      if (isConfirmed) upgradePlan(table, user, plan);
      else chosen.set(null);
    });
  };
  if (upgrades.length === 0) return undefined;
  return (
    <select ref={[(element: HTMLSelectElement) => { select = element; }, onCapture("change", choose)]}>
      <option value="" selected={chosen.signal() === null} />
      <For each={upgrades}>
        {(plan) => (
          <option value={plan.text} selected={chosen.signal() === plan.type}>
            {planName(plan.type)}
          </option>
        )}
      </For>
    </select>
  );
}

// The tier an admin gives a user whatever their plan (frontend/apps/crates/entry/admin/src/users/table/dom.rs:381-426).
//
// Consumers: user-row. Cases: ../users.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { PlanTier } from "../../../../contract/index";
import { onCapture } from "../../../../lib/listen";
import { createMutable } from "../../../../lib/mutable";
import type { EditableUser } from "../editable-user";
import { setTierOverride } from "./actions";
import { ask } from "./ask";
import type { UsersTableState } from "./state";

const STR_OVERRIDE = { title: "Override tier", message: "Are you sure you want to override the plan tier?", confirmText: "Yes", cancelText: "Cancel" };
const STR_BASIC = "Basic";
const STR_PRO = "Pro";

const TIERS: Readonly<Record<string, PlanTier>> = { Basic: "Basic", Pro: "Pro" };

export interface TierSelectProps {
  table: UsersTableState;
  user: EditableUser;
}

export function TierSelect(props: TierSelectProps): JSX.Element {
  const { table, user } = props;
  // Boxed: each cancel makes the box anew.
  const shown = createMutable({ tier: user.tierOverride });
  const change = (select: HTMLSelectElement): void =>
    ask(STR_OVERRIDE, (isConfirmed) => {
      if (isConfirmed) setTierOverride(table, user, TIERS[select.value] ?? null);
      // Legacy behavior: after a no the box is empty, whatever the user's tier is (users/table/dom.rs:419-421, PB-Q-admin-people-22).
      else shown.set({ tier: null });
    });
  return (
    <Show when={shown.signal()} keyed>
      {({ tier }) => {
        let select: HTMLSelectElement | undefined;
        const attach = (element: HTMLSelectElement): void => {
          select = element;
        };
        const onChange = (): void => {
          if (select !== undefined) change(select);
        };
        return (
          <select ref={[attach, onCapture("change", onChange)]}>
            <option value="" selected={tier === null} />
            <option value="Basic" selected={tier === "Basic"}>{STR_BASIC}</option>
            <option value="Pro" selected={tier === "Pro"}>{STR_PRO}</option>
          </select>
        );
      }}
    </Show>
  );
}

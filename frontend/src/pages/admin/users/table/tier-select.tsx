// The tier an admin gives a user whatever their plan.
//
// Consumers: user-row. Cases: ../users.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { PlanTier } from "../../../../contract/index";
import { onCapture } from "../../../../lib/listen";
import { ask } from "../../ask";
import type { EditableUser } from "../editable-user";
import type { UsersState } from "../state";
import { setTierOverride } from "./actions";

const STR_LABEL = "Tier override";
const STR_OVERRIDE = { title: "Override tier", message: "Are you sure you want to override the plan tier?", confirmText: "Yes", cancelText: "Cancel" };

const TIERS: readonly PlanTier[] = ["Basic", "Pro"];

export interface TierSelectProps {
  state: UsersState;
  user: EditableUser;
}

export function TierSelect(props: TierSelectProps): JSX.Element {
  const { state, user } = props;
  let select: HTMLSelectElement | undefined;
  const showSaved = (): void => {
    if (select !== undefined) select.value = user.tierOverride ?? "";
  };
  const change = (): void => {
    const tier = TIERS.find((each) => each === select?.value) ?? null;
    ask(STR_OVERRIDE, (isConfirmed) => {
      if (isConfirmed) setTierOverride(state, user, tier, showSaved);
      else showSaved();
    });
  };
  return (
    <select aria-label={STR_LABEL} ref={[(element: HTMLSelectElement) => { select = element; }, onCapture("change", change)]}>
      <option value="" selected={user.tierOverride === null} />
      {/* Not one to choose, but a user can have it. */}
      <Show when={user.tierOverride === "Free"}>
        <option value="Free" selected disabled>{user.tierOverride}</option>
      </Show>
      <For each={TIERS}>{(tier) => <option value={tier} selected={user.tierOverride === tier}>{tier}</option>}</For>
    </select>
  );
}

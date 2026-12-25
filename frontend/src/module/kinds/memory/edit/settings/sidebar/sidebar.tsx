// Memory's Play Settings tab: all pairs or a number of them, and the time limit.
//
// Owns: entry/module/memory/edit/src/settings/sidebar/{dom,state}.rs.
// Consumers: ../../state.ts.
// Cases: sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { createMutable } from "../../../../../../lib/mutable";
import { MAX_LIST_WORDS } from "../../../../../../lib/module-body/cards";
import { createSettingsButton, createSettingsValue, customKind } from "../../../../../shell/edit/settings/button/state";
import { Settings } from "../../../../../shell/edit/settings/settings";
import { moduleSettingsLine, moduleSettingsLineWithLabel, type ModuleSettings } from "../../../../../shell/edit/settings/state";
import type { Base } from "../state";
import { setDefaultPairs, setHasTimeLimit, setPairsToDisplay, setTimeLimit, toggleUseDefaultPairs } from "./actions";

const STR_VIEW_ALL_PAIRS = "Should student view all pairs?";
const STR_SHOW_MAX = "show max";
const STR_TOO_MANY_PAIRS = `We can only show a maximum of ${MAX_LIST_WORDS} pairs in a memory game.`;

export interface SidebarSettingsProps {
  base: Base;
}

export function SidebarSettings(props: SidebarSettingsProps): JSX.Element {
  const { base } = props;
  const { showAllPairs, pairsToDisplay, hasTimeLimit, timeLimit } = base.extra.settings;
  if (showAllPairs.get()) setDefaultPairs(base);
  const tooltip = createMutable<string | undefined>(undefined);

  const moduleSettings = (pairCount: number): ModuleSettings => ({
    lines: [
      moduleSettingsLineWithLabel(STR_VIEW_ALL_PAIRS, [
        // Assess & Review JIGs: always a set number of pairs per play.
        base.assessReview
          ? undefined
          : createSettingsButton({
              kind: pairCount > MAX_LIST_WORDS ? customKind("cards-show-all", STR_SHOW_MAX) : "cards-show-all",
              active: () => showAllPairs.signal(),
              onClick: () => toggleUseDefaultPairs(base),
            }),
        createSettingsButton({
          kind: "cards-show-some",
          active: () => !showAllPairs.signal(),
          value: createSettingsValue({
            value: pairsToDisplay,
            onChange: (value) => {
              if (setPairsToDisplay(base, value)) tooltip.set(STR_TOO_MANY_PAIRS);
            },
          }),
          // Legacy behavior: settings/sidebar/dom.rs:54-59 (PB-Q-memory-34): the click shows the number without saving it.
          onClick: () => {
            if (!showAllPairs.get()) return;
            showAllPairs.set(false);
            setDefaultPairs(base);
          },
          tooltip,
        }),
      ]),
      moduleSettingsLine("time-limit", [
        createSettingsButton({ kind: "time-limit-off", active: () => !hasTimeLimit.signal(), onClick: () => setHasTimeLimit(base, false) }),
        createSettingsButton({
          kind: "time-limit",
          active: () => hasTimeLimit.signal(),
          value: createSettingsValue({ value: timeLimit.get(), onChange: (value) => setTimeLimit(base, value) }),
          onClick: () => setHasTimeLimit(base, true),
        }),
      ]),
    ],
  });

  return (
    // Boxed: the lines are built again for every change of the pairs, also at the same number.
    <Show when={{ pairCount: base.pairs.signal().length }} keyed>
      {({ pairCount }) => <Settings state={moduleSettings(pairCount)} />}
    </Show>
  );
}

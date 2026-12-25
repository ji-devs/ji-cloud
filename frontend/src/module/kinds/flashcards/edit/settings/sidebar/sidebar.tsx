// Flashcards' Play Settings tab: how a pair is shown, which card is face up, and how many pairs a play has.
//
// Owns: entry/module/flashcards/edit/src/settings/sidebar/dom.rs.
// Consumers: ../../state.ts.
// Cases: sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import type { DisplayMode } from "../../../../../../contract/index";
import { routedEffect } from "../../../../../../lib/routed";
import { createSettingsButton, createSettingsValue, customKind, type SettingsButton } from "../../../../../shell/edit/settings/button/state";
import { Settings } from "../../../../../shell/edit/settings/settings";
import { moduleSettingsLineWithLabel, type ModuleSettings } from "../../../../../shell/edit/settings/state";
import type { Base } from "../state";
import { setDisplayMode, setViewPairs, showAll, showSome, toggleSwap } from "./actions";

const STR_DISPLAY = "How should card pairs be displayed?";
const STR_FACE_UP = "Which card should be face-up?";
const STR_VIEW_ALL = "Should student view all pairs?";
const STR_SWAP = "swap";

export interface SidebarSettingsProps {
  base: Base;
}

export function SidebarSettings(props: SidebarSettingsProps): JSX.Element {
  const base = untrack(() => props.base);
  const { swap, viewAll, viewPairs } = base.extra.settings;

  // While all pairs show, the number is only the one that "show some" offers.
  routedEffect(
    () => base.pairs.signal(),
    (pairs) => {
      if (viewPairs.get() <= pairs.length) return;
      if (viewAll.get()) viewPairs.set(pairs.length);
      else setViewPairs(base, pairs.length);
    },
  );

  const moduleSettings: ModuleSettings = {
    lines: [
      moduleSettingsLineWithLabel(STR_DISPLAY, [displayModeButton(base, "Double"), displayModeButton(base, "Single")]),
      moduleSettingsLineWithLabel(STR_FACE_UP, [
        createSettingsButton({ kind: customKind("swap", STR_SWAP), active: () => swap.signal(), onClick: () => toggleSwap(base) }),
      ]),
      moduleSettingsLineWithLabel(STR_VIEW_ALL, [
        // Assess & Review JIGs: a set number of pairs per play.
        base.assessReview ? undefined : createSettingsButton({ kind: "cards-show-all", active: () => viewAll.signal(), onClick: () => showAll(base) }),
        createSettingsButton({
          kind: "cards-show-some",
          active: () => !viewAll.signal(),
          // Shares the setting, so that a number kept inside the pairs shows.
          value: createSettingsValue({ value: viewPairs, onChange: (value) => setViewPairs(base, value) }),
          onClick: () => showSome(base),
        }),
      ]),
    ],
  };

  return <Settings state={moduleSettings} />;
}

function displayModeButton(base: Base, displayMode: DisplayMode): SettingsButton {
  return createSettingsButton({
    kind: displayMode === "Single" ? "card-single" : "card-double",
    active: () => base.extra.settings.displayMode.signal() === displayMode,
    onClick: () => setDisplayMode(base, displayMode),
  });
}

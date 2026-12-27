// The question of a page that works as a menu: where the student goes after an activity that a link opened.
//
// Consumers: the play settings of Cover and Poster. Cases: ../step-3.test.tsx.
import type { JSX } from "@solidjs/web";
import type { AfterLink } from "../../../../../../../../../contract/index";
import type { Mutable } from "../../../../../../../../../lib/mutable";
import { createSettingsButton, type SettingsButton } from "../../../../../../../../shell/edit/settings/button/state";
import { moduleSettingsLineWithLabel, type ModuleSettings, type ModuleSettingsLine } from "../../../../../../../../shell/edit/settings/state";
import type { HistoryState } from "../../../../../../../../shell/edit/history/state";
import { hasLinks } from "../../../../../../../../systems/stickers/link/state";
import type { Stickers } from "../../../../../../../../systems/stickers/state";

const STR_AFTER_LINK = "When a student finishes an activity opened from here:";
const STR_RETURN = "return to this page";
const STR_CARRY_ON = "carry on in order";

export interface BaseWithLinks {
  readonly stickers: Stickers;
  readonly playSettings: { readonly afterLink: Mutable<AfterLink> };
  readonly history: HistoryState<{ content: { play_settings: { after_link?: AfterLink } } | null }>;
}

function setAfterLink({ playSettings, history }: BaseWithLinks, afterLink: AfterLink): void {
  playSettings.afterLink.set(afterLink);
  history.pushModify((raw) => {
    if (raw.content !== null) raw.content.play_settings.after_link = afterLink;
  });
}

const LINE = { fill: "none", stroke: "currentColor", "stroke-width": "4", "stroke-linecap": "round", "stroke-linejoin": "round" } as const;

function ReturnIcon(): JSX.Element {
  return <path {...LINE} d="M26 18 L16 28 L26 38 M16 28 H38 A9 9 0 0 1 38 46 H28" />;
}

function CarryOnIcon(): JSX.Element {
  return <path {...LINE} d="M16 32 H46 M36 22 L46 32 L36 42" />;
}

function afterLinkLine(base: BaseWithLinks): ModuleSettingsLine {
  const button = (afterLink: AfterLink, id: string, label: string, Icon: () => JSX.Element): SettingsButton =>
    createSettingsButton({
      kind: { kind: undefined, id, label, Icon },
      active: () => base.playSettings.afterLink.signal() === afterLink,
      onClick: () => setAfterLink(base, afterLink),
    });
  return moduleSettingsLineWithLabel(STR_AFTER_LINK, [
    button("Return", "after-link-return", STR_RETURN, ReturnIcon),
    button("CarryOn", "after-link-carry-on", STR_CARRY_ON, CarryOnIcon),
  ]);
}

/** The settings, with the question as their last line while the page has links. */
export function withAfterLink(base: BaseWithLinks, settings: ModuleSettings): ModuleSettings {
  const all = [...settings.lines, afterLinkLine(base)];
  return {
    get lines() {
      return hasLinks(base.stickers) ? all : settings.lines;
    },
  };
}

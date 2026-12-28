// What students are told before they dig, when the teacher has written nothing.
//
// Consumers: ../edit/base/sidebar/settings-step.tsx, ../play. Cases: ../edit/editor.test.tsx, ../play/player.test.tsx.
import type { DigSitePlaySettings } from "../../../../contract/index";
import { digSiteHiddenCount } from "../../../../lib/module-body/dig-site";

export function defaultInstructions(settings: DigSitePlaySettings, setSize: number): string {
  const count = digSiteHiddenCount(settings, setSize);
  return `Dig with the pick or the shovel. Brush off the dirt. Find ${count === 1 ? "1 artifact" : `${count} artifacts`}!`;
}

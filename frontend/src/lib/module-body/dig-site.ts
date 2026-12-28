// The body of a Dig Site: its steps, its settings, how much a round hides and when it is complete. It has no modes.
//
// Copies shared/rust/src/domain/module/body/dig_site.rs. Used by: module/kinds/dig-site, pages/classroom/code-sessions.
// Checked by: module-body.test.ts against contract/generated/fixtures/module-body.json.
import {
  bodyToBodyByKind,
  digSiteBody,
  type DigSiteArtifact,
  type DigSiteContent,
  type DigSiteModuleData,
  type DigSitePlaySettings,
  type DigSiteStep,
} from "../../contract/index";
import { contentBodyExt, defaultModuleAssist, stepExt, UNIT_MODE, type BodyExt, type StepExt } from "./body";

/** SET_SIZE: the fewest and the most artifacts in a set. */
export const DIG_SITE_SET_SIZE = { min: 2, max: 20 } as const;
/** GRID_SIZE: the fewest and the most squares along each side of the site. */
export const DIG_SITE_GRID_SIZE = { min: 2, max: 4 } as const;
/** MAX_PER_ROUND: the most artifacts that a round hides. */
export const DIG_SITE_MAX_PER_ROUND = 8;
/** What a find is worth. It is not saved with the activity. */
export const DIG_SITE_POINTS_EACH = 2;

/** `impl StepExt for Step` */
export const DIG_SITE_STEPS: StepExt<DigSiteStep> = stepExt({ One: "Period", Two: "Artifacts", Three: "Settings", Four: "Preview" });

/** PlaySettings::default() */
export function defaultDigSitePlaySettings(): DigSitePlaySettings {
  return { grid_size: 4, artifacts_per_round: 4, listen_to_end: true, show_text: true };
}

const isFilled = (text: string): boolean => text.trim() !== "";
const isWithin = ({ min, max }: { readonly min: number; readonly max: number }, value: number): boolean => value >= min && value <= max;

/** Artifact::is_complete: it has a name, a look, and something to read or hear. */
export function isDigSiteArtifactComplete({ name, info, model, image, audio }: DigSiteArtifact): boolean {
  return isFilled(name) && (model !== null || image !== null) && (audio !== null || isFilled(info));
}

/** Content::hidden_count: never more than the squares or the set. */
export function digSiteHiddenCount({ grid_size, artifacts_per_round }: DigSitePlaySettings, setSize: number): number {
  return Math.min(artifacts_per_round, grid_size ** 2, setSize, DIG_SITE_MAX_PER_ROUND);
}

/** Content::is_complete */
export function isDigSiteContentComplete({ period, artifacts, play_settings }: DigSiteContent): boolean {
  return (
    isFilled(period.name) &&
    isWithin(DIG_SITE_SET_SIZE, artifacts.length) &&
    isWithin(DIG_SITE_GRID_SIZE, play_settings.grid_size) &&
    play_settings.artifacts_per_round > 0 &&
    artifacts.every(isDigSiteArtifactComplete)
  );
}

/** `impl BodyExt<(), Step> for ModuleData`, BodyConvert (converts to nothing) and TryFrom<Body> */
export const digSiteBodyExt: BodyExt<DigSiteModuleData, null, DigSiteStep> = contentBodyExt<DigSiteContent, null, DigSiteStep>({
  kind: "DigSite",
  modes: UNIT_MODE,
  steps: DIG_SITE_STEPS,
  asBody: digSiteBody,
  tryFromBody: (body) => {
    const value = bodyToBodyByKind(body);
    return value.kind === "DigSite" ? { ok: true, value: value.data } : { ok: false, error: "cannot convert body to dig site!" };
  },
  newContent: (_mode, theme) => ({
    editor_state: { step: DIG_SITE_STEPS.default, steps_completed: [] },
    theme,
    instructions: defaultModuleAssist(),
    starter: "SecondTemple",
    period: { name: "", dates: "", location: "", landscape: "JerusalemUnderground" },
    artifacts: [],
    play_settings: defaultDigSitePlaySettings(),
  }),
  themed: (content) => content,
  isContentComplete: isDigSiteContentComplete,
});

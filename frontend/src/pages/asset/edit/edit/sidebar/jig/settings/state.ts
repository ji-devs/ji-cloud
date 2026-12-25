// The JIG settings popup of the sidebar header
// (frontend/apps/crates/entry/asset/edit/src/edit/sidebar/jig/settings/{state,actions}.rs).
//
// Owns: which page of the popup is open, and saving the settings: every change sends all of them through this
// popup's own loader, so a change aborts the save before it. Consumers: jig-settings*.tsx, ../actions.ts,
// ../../header/header.tsx. Cases: settings.test.ts.
import type { AudioBackground, JigUpdateDraftDataRequest } from "../../../../../../../contract/index";
import type { AsyncLoader } from "../../../../../../../lib/async-loader";
import type { EditableJig } from "../../../../../../../lib/editable-asset/index";
import { createMutable, type Mutable } from "../../../../../../../lib/mutable";

export type FeedbackTab = "Positive" | "Negative";
export type ActiveSettingsPopup = { readonly kind: "Main" } | { readonly kind: "Background" } | { readonly kind: "Feedback"; readonly tab: FeedbackTab };

export interface JigSettings {
  readonly jig: EditableJig;
  /** Whether the JIG has arrived: a change saves all settings, so before that it would save the default ones. */
  readonly isLoaded: Mutable<boolean>;
  /** Each value is a new object: setting the page that is open builds it again. */
  readonly activePopup: Mutable<ActiveSettingsPopup | null>;
  readonly loader: AsyncLoader;
}

export function createJigSettings(jig: EditableJig, isLoaded: Mutable<boolean>, loader: AsyncLoader): JigSettings {
  return { jig, isLoaded, activePopup: createMutable<ActiveSettingsPopup | null>(null), loader };
}

/** get_jig_update_req */
export function jigUpdateRequest({ jig }: JigSettings): JigUpdateDraftDataRequest {
  return {
    defaultPlayerSettings: { direction: jig.direction.get(), scoring: jig.scoring.get(), dragAssist: jig.dragAssist.get() },
    theme: jig.theme.get(),
    audioBackground: jig.audioBackground.get(),
    audioEffects: { feedbackPositive: [...jig.feedbackPositive.get()], feedbackNegative: [...jig.feedbackNegative.get()] },
  };
}

/** update_jig_settings: the request is made from the settings now; the answer is ignored. */
export function updateJigSettings(settings: JigSettings): void {
  const request = jigUpdateRequest(settings);
  settings.loader.load(async (run, client) => {
    await run(client.withAuth("jig.UpdateDraftData", { jig_id: settings.jig.id }, request));
  });
}

/** on_background_audio_click: the checkboxes of the list work as one choice. */
export function onBackgroundAudioChange(settings: JigSettings, checked: boolean, background: AudioBackground): void {
  settings.jig.audioBackground.set(checked ? background : null);
  updateJigSettings(settings);
}

/** The click on a feedback sound's checkbox. */
export function toggleFeedback<T>(settings: JigSettings, list: Mutable<ReadonlySet<T>>, option: T): void {
  const next = new Set(list.get());
  if (!next.delete(option)) next.add(option);
  list.set(next);
  updateJigSettings(settings);
}

/** The gear button; it does nothing until the JIG has arrived. */
export function toggleSettingsPopup(settings: JigSettings): void {
  if (!settings.isLoaded.get()) return;
  settings.activePopup.update((popup) => (popup === null ? { kind: "Main" } : null));
}

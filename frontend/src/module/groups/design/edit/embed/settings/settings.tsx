// The settings of the embed: how a YouTube video plays and what happens at its end. No other host has any.
//
// Owns: components/src/module/_groups/design/edit/embed/settings/dom.rs. Consumers: step 3 of module/kinds/{video,embed}.
// Legacy behavior: frontend/apps/crates/components/src/module/_groups/design/edit/embed/settings/dom.rs:55-62
// (PB-Q-embed-18): "play on click" is on while autoplay is off, so a click on it when it is on turns autoplay on.
// Cases: settings.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import { createSettingsButton } from "../../../../../shell/edit/settings/button/state";
import { Settings } from "../../../../../shell/edit/settings/settings";
import { moduleSettingsLine, type ModuleSettings } from "../../../../../shell/edit/settings/state";
import type { UrlHostKind } from "../../../../../systems/stickers/embed/types/types";
import type { VideoEmbed } from "../../../../../systems/stickers/embed/types/video";
import { setUnsetNextAction, toggleOption } from "./actions";
import type { EmbedSettingsState } from "./state";

const STR_NO_EMBED = "Please select an embed in step 2 before editing settings";

const HOST_NAMES: Readonly<Record<UrlHostKind | "Vimeo", string>> = {
  Vimeo: "Vimeo",
  GoogleDoc: "Google Doc",
  GoogleForm: "Google Form",
  GoogleSheet: "Google Sheet",
  GoogleSlide: "Google Slide",
  Edpuzzle: "Edpuzzle",
  Puzzel: "Puzzel",
  Quizlet: "Quizlet",
  Thinglink: "Thinglink",
  Sutori: "Sutori",
};

export interface EmbedSettingsProps<T> {
  /**
   * Read once, with the embed it has then.
   * Legacy behavior: frontend/apps/crates/components/src/module/_groups/design/edit/embed/settings/dom.rs:16-17
   * (PB-C5-embed-settings-stale): the Delete key also removes the embed while its settings show; they stay and still react.
   */
  readonly state: EmbedSettingsState<T>;
}

export function EmbedSettings<T>(props: EmbedSettingsProps<T>): JSX.Element {
  const state = untrack(() => props.state);
  const host = state.embed.get()?.host.get();
  if (host === undefined) return <div>{STR_NO_EMBED}</div>;
  if (host.kind !== "Youtube") return <div>{`No settings for ${HOST_NAMES[host.kind]}`}</div>;
  return <Settings state={youtubeSettings(state, host.embed)} />;
}

/** render_settings_youtube. */
function youtubeSettings<T>(state: EmbedSettingsState<T>, youtube: VideoEmbed): ModuleSettings {
  const { autoplay, captions, muted, doneAction } = youtube;
  return {
    lines: [
      moduleSettingsLine("video-play", [
        createSettingsButton({ kind: "play-click", active: () => !autoplay.signal(), onClick: () => toggleOption(state, youtube, "autoplay") }),
        createSettingsButton({ kind: "video-captions", active: captions.signal, onClick: () => toggleOption(state, youtube, "captions") }),
        createSettingsButton({ kind: "mute", active: muted.signal, onClick: () => toggleOption(state, youtube, "muted") }),
      ]),
      moduleSettingsLine("next", [
        createSettingsButton({ kind: "continue-click", active: () => doneAction.signal() === null, onClick: () => setUnsetNextAction(state, youtube, null) }),
        createSettingsButton({ kind: "continue-automatically", active: () => doneAction.signal() === "Next", onClick: () => setUnsetNextAction(state, youtube, "Next") }),
      ]),
    ],
  };
}

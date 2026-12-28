// The settings of the embed: how a YouTube video plays and what happens at its end. No other host has any.
//
// Owns: components/src/module/_groups/design/edit/embed/settings/dom.rs. Consumers: step 3 of module/kinds/{video,embed}.
// Cases: settings.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import { emitted, routedMemo } from "../../../../../../lib/routed";
import { createSettingsButton, customKind } from "../../../../../shell/edit/settings/button/state";
import { Settings } from "../../../../../shell/edit/settings/settings";
import { moduleSettingsLine, moduleSettingsLineWithLabel, type ModuleSettings } from "../../../../../shell/edit/settings/state";
import type { EmbedHostState, UrlHostKind } from "../../../../../systems/stickers/embed/types/types";
import type { VideoEmbed } from "../../../../../systems/stickers/embed/types/video";
import { setAutoplay, setDoneAction, toggleOption } from "./actions";
import type { EmbedSettingsState } from "./state";

const STR_NO_EMBED = "Please select an embed in step 2 before editing settings";

const STR_PLAY_AUTOMATICALLY = "play automatically";
const STR_PLAY: Readonly<Record<EmbedSettingsState["noun"], string>> = { video: "How to play your video:", content: "How to play your embedded content:" };
const STR_AT_END: Readonly<Record<EmbedSettingsState["noun"], string>> = { video: "after video", content: "end of content" };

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
  /** Read once. */
  readonly state: EmbedSettingsState<T>;
}

export function EmbedSettings<T>(props: EmbedSettingsProps<T>): JSX.Element {
  const state = untrack(() => props.state);
  // The Delete key removes the embed while its settings show.
  const host = routedMemo<EmbedHostState | null>(() => state.embed.signal()?.host.signal() ?? null);
  return (
    <Show when={emitted(host)} fallback={<div>{STR_NO_EMBED}</div>} keyed>
      {(shown) => (shown.kind === "Youtube" ? <Settings state={youtubeSettings(state, shown.embed)} /> : <div>{`No settings for ${HOST_NAMES[shown.kind]}`}</div>)}
    </Show>
  );
}

/** render_settings_youtube. */
function youtubeSettings<T>(state: EmbedSettingsState<T>, youtube: VideoEmbed): ModuleSettings {
  const { autoplay, captions, muted, doneAction } = youtube;
  return {
    lines: [
      moduleSettingsLineWithLabel(STR_PLAY[state.noun], [
        createSettingsButton({ kind: "play-click", active: () => !autoplay.signal(), onClick: () => setAutoplay(state, youtube, false) }),
        createSettingsButton({ kind: customKind("continue-automatically", STR_PLAY_AUTOMATICALLY), active: autoplay.signal, onClick: () => setAutoplay(state, youtube, true) }),
        createSettingsButton({ kind: "video-captions", active: captions.signal, onClick: () => toggleOption(state, youtube, "captions") }),
        createSettingsButton({ kind: "mute", active: muted.signal, onClick: () => toggleOption(state, youtube, "muted") }),
      ]),
      moduleSettingsLine("next", [
        createSettingsButton({ kind: "continue-click", active: () => doneAction.signal() === null, onClick: () => setDoneAction(state, youtube, null) }),
        createSettingsButton({ kind: customKind("continue-automatically", STR_AT_END[state.noun]), active: () => doneAction.signal() === "Next", onClick: () => setDoneAction(state, youtube, "Next") }),
      ]),
    ],
  };
}

// The first view of the share popup: a JIG's settings and the ways to share
// (components/src/share_asset/dom.rs:158-339, elements/src/core/share-jig/main.ts). Consumers: share-asset.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { event as analyticsEvent } from "../../lib/analytics";
import { writeText } from "../../lib/clipboard";
import { onCapture } from "../../lib/listen";
import { createMutable, type Mutable } from "../../lib/mutable";
import { FaButton } from "../fa-button/fa-button";
import { hostAttrs } from "../host";
import { InputSwitch } from "../input-switch/input-switch";
import { InputSwitchDirection } from "../input-switch-direction/input-switch-direction";
import { PopupBody } from "../popup-body/popup-body";
import { CopyFeedback } from "./copy-feedback";
import { ShareOption } from "./share-option";
import styles from "./share-popup.module.css";
import { setCopied, type ShareState } from "./state";

const STR_SHARING_OPTIONS = "Sharing Options";
const STR_SETTINGS_FIRST = "Choose JIG settings BEFORE sharing";
const STR_SCORING = "Scoring & Assessment";
const STR_SHARE_STUDENTS = "Share with students";
const STR_CODE_LABEL = "Share with code";
const STR_CLASSROOM = "Share to Google Classroom";
const STR_MS_TEAMS = "Share to Microsoft Teams";
const STR_EMBED_LABEL = "Embed this ";
const STR_SHARE_LABEL = "Share on social";
const STR_AMAZING_JIG = "Found this amazing game on Jigzi!";

/** ShareAsset::asset_type_name */
export function assetTypeName({ asset }: ShareState): string {
  if ("jig" in asset) return "JIG";
  if ("playlist" in asset) return "playlist";
  return "resource" in asset ? "resource" : "course";
}

function hasNativeShare(): boolean {
  return Reflect.get(window.navigator, "share") !== undefined;
}

function shareTo(base: string, url: string): void {
  window.open(`${base}${encodeURIComponent(url)}`, "_blank");
}

export function ShareMain(props: { state: ShareState }): JSX.Element {
  // In the capture phase, so no listener inside the popup and none in the bubble phase of the window (every open
  // overlay's close) gets a mousedown made in it.
  const host = hostAttrs("ShareMain", styles["host"], () => ({ ref: onCapture("mousedown", (event) => event.stopPropagation()) }));
  return (
    <span {...host}>
      <PopupBody
        host={{ class: styles["popup"], "data-shadow": "" }}
        close={<FaButton icon="fa-light fa-xmark" host={{ "data-slot": "close", ref: onCapture("click", () => props.state.activePopup.set(undefined)) }} />}
        heading={<h3 data-slot="heading">{STR_SHARING_OPTIONS}</h3>}
        body={
          <div class={styles["mainBody"]} data-slot="body">
            <Show when={"jig" in props.state.asset}>
              <Settings state={props.state} />
            </Show>
            <Options state={props.state} />
          </div>
        }
      />
    </span>
  );
}

function Settings(props: { state: ShareState }): JSX.Element {
  return (
    <div class={styles["settings"]}>
      <p class={styles["settingsText"]}>{STR_SETTINGS_FIRST}</p>
      <InputSwitchDirection
        disabled={props.state.isUrlLoading.signal()}
        direction={props.state.direction.signal()}
        onDirection={({ direction }) => props.state.setDirection(direction)}
        host={{ "data-slot": "settings" }}
      />
      {/* for="": the text beside the switch does not toggle it. */}
      <label for="" data-slot="settings">
        <InputSwitch
          disabled={props.state.isUrlLoading.signal()}
          enabled={props.state.scoring.signal()}
          onToggle={({ value }) => props.state.setScoring(value)}
        />
        {STR_SCORING}
      </label>
    </div>
  );
}

function Options(props: { state: ShareState }): JSX.Element {
  // Of this view only: opening the view again shows the first label.
  const playlistLinkCopied = createMutable(false);
  const disabled = () => props.state.isUrlLoading.signal() || props.state.shareUrl.signal() === "";
  const copiedLabel = () => `${"playlist" in props.state.asset ? "Playlist" : assetTypeName(props.state)} link copied`;
  const ifCanShare = (option: string, action: () => void) => () => {
    if (!props.state.canShare()) return;
    countShare(option);
    action();
  };
  const countShare = (option: string): void => analyticsEvent("Share Option Click", { "Share Option": option, "Asset Type": assetTypeName(props.state) });
  const copy = (url: string, copied: Mutable<boolean>) => {
    writeText(url);
    setCopied(copied);
  };
  const shareNatively = () => {
    const { activePopup, shareUrl } = props.state;
    countShare("Social");
    activePopup.set(undefined);
    void navigator.share({ url: shareUrl.get(), text: STR_AMAZING_JIG, title: STR_AMAZING_JIG });
  };
  return (
    <div class={styles["options"]}>
      <Show when={"playlist" in props.state.asset}>
        <ShareOption kind="students" disabled={disabled()} onClick={ifCanShare("Students", () => copy(props.state.studentShareUrl.get(), playlistLinkCopied))}>
          <CopyFeedback copied={{ value: playlistLinkCopied.signal() }} label={(copied) => (copied ? copiedLabel() : STR_SHARE_STUDENTS)} />
        </ShareOption>
      </Show>
      <Show when={"jig" in props.state.asset}>
        <ShareOption kind="code" disabled={disabled()} onClick={ifCanShare("Code", () => props.state.activePopup.set("code"))}>
          {STR_CODE_LABEL}
        </ShareOption>
      </Show>
      <ShareOption
        kind="google-classroom"
        disabled={disabled()}
        onClick={ifCanShare("Google Classroom", () => shareTo("https://classroom.google.com/share?url=", props.state.studentShareUrl.get()))}
      >
        {STR_CLASSROOM}
      </ShareOption>
      <ShareOption
        kind="ms-teams"
        disabled={disabled()}
        onClick={ifCanShare("Microsoft Teams", () => shareTo("https://teams.microsoft.com/share?href=", props.state.studentShareUrl.get()))}
      >
        {STR_MS_TEAMS}
      </ShareOption>
      <div class={styles["divider"]} />
      <ShareOption
        kind="copy"
        disabled={disabled()}
        onClick={() => {
          if (!props.state.canPlay()) return;
          countShare("Copy Link");
          copy(props.state.shareUrl.get(), props.state.linkCopied);
        }}
      >
        <CopyFeedback copied={{ value: props.state.linkCopied.signal() }} label={(copied) => (copied ? copiedLabel() : `Copy ${assetTypeName(props.state)} link`)} />
      </ShareOption>
      <Show when={!("resource" in props.state.asset)}>
        <ShareOption kind="embed" disabled={disabled()} onClick={ifCanShare("Embed", () => props.state.activePopup.set("embed"))}>
          {`${STR_EMBED_LABEL}${assetTypeName(props.state)}`}
        </ShareOption>
      </Show>
      <Show when={hasNativeShare()}>
        <ShareOption kind="share" disabled={disabled()} onClick={shareNatively}>
          {STR_SHARE_LABEL}
        </ShareOption>
      </Show>
    </div>
  );
}

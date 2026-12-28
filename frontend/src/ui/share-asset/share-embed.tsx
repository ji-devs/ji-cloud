// The view with the code that embeds the asset in another page
// (components/src/share_asset/dom.rs:461-516, elements/src/core/share-jig/embed.ts). Consumers: share-asset.tsx.
import type { JSX } from "@solidjs/web";
import { writeText } from "../../lib/clipboard";
import { onCapture } from "../../lib/listen";
import { ButtonRect } from "../button-rect/button-rect";
import { hostAttrs } from "../host";
import { PopupBody } from "../popup-body/popup-body";
import { CopyFeedback } from "./copy-feedback";
import { BackButton, CloseButton } from "./share-code";
import { assetTypeName } from "./share-main";
import styles from "./share-popup.module.css";
import { setCopied, type ShareState } from "./state";

const STR_EMBED_HEADER = "Embed this";
const STR_EMBED_CODE = "Embed code:";
const STR_COPY_CODE = "Copy code";
const STR_COPIED_CODE = "Embed code copied";

export function ShareEmbed(props: { state: ShareState }): JSX.Element {
  const host = hostAttrs("ShareEmbed", [styles["host"], styles["white"]].join(" "), () => ({
    ref: onCapture("mousedown", (event) => event.stopPropagation()),
  }));
  const copy = () => {
    writeText(props.state.embedCode());
    setCopied(props.state.copiedEmbed);
  };
  return (
    <span {...host}>
      <PopupBody
        host={{ class: styles["popup"], "data-shadow": "" }}
        back={<BackButton state={props.state} />}
        close={<CloseButton state={props.state} />}
        heading={<h3 data-slot="heading">{`${STR_EMBED_HEADER} ${assetTypeName(props.state)}`}</h3>}
        body={
          <div data-slot="body" class={styles["embedBody"]}>
            <label class={styles["label"]}>
              {STR_EMBED_CODE}
              <textarea class={styles["embedCode"]} form="" readonly data-shadow="">
                {props.state.embedCode()}
              </textarea>
            </label>
            {/* Bubble phase (EventOptions::bubbles()): after the button's own listener. */}
            <div data-slot="copy" onClick={(event) => event.stopPropagation()}>
              <ButtonRect color="blue" kind="text" disabled={props.state.isUrlLoading.signal()} host={{ ref: onCapture("click", copy) }}>
                <CopyFeedback copied={{ value: props.state.copiedEmbed.signal() }} label={(copied) => (copied ? STR_COPIED_CODE : STR_COPY_CODE)} />
              </ButtonRect>
            </div>
          </div>
        }
      />
    </span>
  );
}

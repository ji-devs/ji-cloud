// The view that makes a student code for a JIG and shows it
// (components/src/share_asset/dom.rs:341-459, elements/src/core/share-jig/{students,gen-code-button}.ts).
// Consumers: share-asset.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { unwrapJi } from "../../lib/crash";
import { onCapture } from "../../lib/listen";
import { ButtonEmpty } from "../button-empty/button-empty";
import { ButtonRect } from "../button-rect/button-rect";
import { hostAttrs } from "../host";
import { ImgUi } from "../img-ui/img-ui";
import { PopupBody } from "../popup-body/popup-body";
import { CopyFeedback } from "./copy-feedback";
import styles from "./share-popup.module.css";
import { codeString, codeUrl, type ShareState } from "./state";

const STR_CODE_HEADER = "Share with Code";
const STR_CODE_NAME = "Code name";
const STR_CLICK_TO_CREATE = "Click to create a code";
const STR_STUDENT_CODE = "Student Code";
const STR_VALID_UNTIL = "Valid until";
const STR_COPY_CODE = "Copy code";
const STR_COPIED_CODE = "Code copied";
const STR_COPY_URL = "Copy URL";
const STR_COPIED_URL = "URL copied";
const STR_SHOW_QR_CODE = "Show QR code";
const STR_BACK = "Back";
const STR_CLOSE = "×";

/** shared/rust/src/config.rs:8 JIG_PLAYER_SESSION_VALID_DURATION_SECS. */
const CODE_VALID_SECONDS = 60 * 60 * 24 * 365;

const formatter = new Intl.DateTimeFormat(undefined, { year: "numeric", month: "long", day: "numeric" });

export function ShareCode(props: { state: ShareState }): JSX.Element {
  const host = hostAttrs("ShareCode", [styles["host"], styles["white"]].join(" "), () => ({
    ref: onCapture("mousedown", (event) => event.stopPropagation()),
  }));
  return (
    <span {...host}>
      <PopupBody
        host={{ class: styles["popup"], "data-shadow": "" }}
        back={<BackButton state={props.state} />}
        close={<CloseButton state={props.state} />}
        heading={<h3 data-slot="heading">{STR_CODE_HEADER}</h3>}
        body={
          <div data-slot="body" class={styles["studentsBody"]}>
            <Show when={props.state.studentCode.signal() !== undefined} fallback={<CreateCode state={props.state} />}>
              <Code state={props.state} code={props.state.studentCode.signal() ?? 0} />
            </Show>
          </div>
        }
      />
    </span>
  );
}

export function BackButton(props: { state: ShareState }): JSX.Element {
  return (
    <ButtonRect color="blue" kind="text" host={{ "data-slot": "back", ref: onCapture("click", () => props.state.activePopup.set("main")) }}>
      {`< ${STR_BACK}`}
    </ButtonRect>
  );
}

export function CloseButton(props: { state: ShareState }): JSX.Element {
  return <ButtonEmpty host={{ "data-slot": "close", ref: onCapture("click", () => props.state.activePopup.set(undefined)) }}>{STR_CLOSE}</ButtonEmpty>;
}

function CreateCode(props: { state: ShareState }): JSX.Element {
  // Legacy behavior: components/src/share_asset/dom.rs:357-363 (PB-Q-_shared-chrome-74): the button is not disabled
  // while a code is being made, so a double click makes two and shows the last.
  const host = hostAttrs("ShareGenCodeButton", styles["genCode"], () => ({
    "data-slot": "gen-code-button",
    ref: onCapture("click", () => props.state.generateStudentCode()),
  }));
  let input: HTMLInputElement | undefined;
  const readName = onCapture("input", () => props.state.codeName.set(unwrapJi(input).value));
  return (
    <>
      <input placeholder={STR_CODE_NAME} data-slot="name-input" ref={[(element) => (input = element), readName]} />
      <span {...host}>
        <button class={styles["genCodeButton"]} form="">
          {STR_CLICK_TO_CREATE} <span class={styles["genCodeIcon"]}> • • • • </span>
        </button>
      </span>
    </>
  );
}

function Code(props: { state: ShareState; code: number }): JSX.Element {
  const validUntil = () => {
    const date = new Date();
    date.setSeconds(date.getSeconds() + CODE_VALID_SECONDS);
    return formatter.format(date);
  };
  return (
    <>
      <div class={styles["fieldCode"]}>
        <label class={styles["label"]}>
          <span>
            Go to{" "}
            <a class={styles["siteLink"]} href="/">
              Jigzi.org
            </a>{" "}
            and input this code:
          </span>
          <div class={styles["codeIllustration"]}>
            <ImgUi path="core/page-header/kids.svg" />
            <span class={styles["codeIllustrationLabel"]}>{STR_STUDENT_CODE}</span>
          </div>
          <input class={styles["field"]} form="" readonly data-shadow="" defaultValue={codeString(props.code)} />
        </label>
        <div class={styles["under"]}>
          <span class={styles["validUntil"]}>{`${STR_VALID_UNTIL} ${validUntil()}`}</span>
          <ButtonRect kind="text" color="blue" host={{ "data-slot": "copy-code", ref: onCapture("click", () => props.state.copyCode()) }}>
            <CopyFeedback copied={{ value: props.state.copiedStudentCode.signal() }} label={(copied) => (copied ? STR_COPIED_CODE : STR_COPY_CODE)} />
          </ButtonRect>
        </div>
      </div>
      <div class={styles["fieldUrl"]}>
        <label class={styles["label"]}>
          <span>
            <strong class={styles["or"]}>OR</strong> go straight to link:
          </span>
          <input class={styles["field"]} form="" readonly data-shadow="" defaultValue={codeUrl(props.code)} />
        </label>
        <div class={styles["under"]}>
          <ButtonRect color="blue" kind="text" host={{ "data-slot": "copy-url", ref: onCapture("click", () => props.state.copyCodeUrl()) }}>
            <CopyFeedback copied={{ value: props.state.copiedStudentUrl.signal() }} label={(copied) => (copied ? STR_COPIED_URL : STR_COPY_URL)} />
          </ButtonRect>
        </div>
      </div>
      <ButtonRect color="blue" kind="text" host={{ "data-slot": "qr", ref: onCapture("click", () => props.state.showQrCode()) }}>
        {STR_SHOW_QR_CODE}
      </ButtonRect>
    </>
  );
}

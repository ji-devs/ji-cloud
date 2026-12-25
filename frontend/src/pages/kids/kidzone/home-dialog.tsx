// The windows of a student's page (frontend/apps/crates/entry/kids/src/kidzone/home.rs:499-641).
// Consumers: home-screen. Cases: home.test.tsx.
import type { JSX } from "@solidjs/web";
import { createUniqueId, Show } from "solid-js";
import type { FamilyToken, StudentGivenJig, StudentJigSummary } from "../../../contract/index";
import { writeText } from "../../../lib/clipboard";
import { onCapture } from "../../../lib/listen";
import { routedOnSettled } from "../../../lib/routed";
import { familyUrl, qrSvg } from "../../../ui/kidzone/cards";
import { Icon } from "./icon";
import { ListenButton } from "./listen-button";
import { Said } from "./said";
import { Speaker } from "./speaker";
import { spawn } from "./spawn";
import styles from "./styles.module.css";
import { clear, CODE_DIGITS, withError } from "./actions";
import { deleteMine, startGiven } from "./home-actions";
import { Pad } from "./pad";
import type { Home, HomeWindow, KidZone } from "./state";

const STR_CODE = "Type in the JIG code";
const STR_CODE_SPOKEN = "Type in the JIG code.";
const STR_PLAY = "Play";
const STR_SHOWN = "Your teacher can see it now!";
const STR_SHOWN_TEXT = "They’ll play your JIG and tell you what they think.";
const STR_ASK = "Ask your teacher";
const STR_ASK_TEXT = "You can’t make a new JIG right now. You can still play and change the ones you have.";
const STR_FAILED = "That didn’t work";
const STR_FAILED_TEXT = "Check the internet and try again.";
const STR_DELETE_TITLE = "Delete this JIG?";
const STR_DELETE_TEXT = "You can’t get it back.";
const STR_DELETE_SPOKEN = "Delete this JIG? You can’t get it back.";
const STR_DELETE = "Delete";
const STR_LINK = "Show your family";
const STR_LINK_TEXT = "Scan this with a phone, or copy the link.";
const STR_QR = "QR code with your link";
const STR_COPY = "Copy my link";
const STR_COPIED = "Copied!";
const STR_NOT_COPIED = "It couldn’t be copied. Scan the picture instead.";
const STR_CLOSE = "Close";

export interface HomeDialogProps {
  /** All read once. */
  zone: KidZone;
  home: Home;
  /** Playing is no dialog. */
  shown: Exclude<HomeWindow, { kind: "Play" }>;
}

export function HomeDialog(props: HomeDialogProps): JSX.Element {
  const { zone, home, shown } = props;
  const titleId = createUniqueId();
  let dialog: HTMLDialogElement | undefined;
  let isClosed = false;
  routedOnSettled(() => dialog?.showModal());
  const close = (): void => {
    // Closing it, not only removing it, puts the focus back where it was.
    if (!isClosed) dialog?.close();
    isClosed = true;
    clear(zone);
    home.window.set(null);
  };
  return (
    <dialog
      class={styles["window"]}
      aria-labelledby={titleId}
      ref={[
        (element: HTMLDialogElement) => {
          dialog = element;
        },
        onCapture("cancel", close),
      ]}
    >
      <Contents zone={zone} home={home} shown={shown} titleId={titleId} />
      {/* The focus starts here when deleting, so that pressing Enter twice doesn't delete a JIG. */}
      <button class={styles["textButton"]} type="button" autofocus={shown.kind === "Delete"} ref={onCapture("click", close)}>
        {STR_CLOSE}
      </button>
    </dialog>
  );
}

function Contents(props: HomeDialogProps & { readonly titleId: string }): JSX.Element {
  const { zone, home, shown, titleId } = props;
  switch (shown.kind) {
    case "Code":
      return (
        <>
          <Said words={() => withError(zone, STR_CODE_SPOKEN)}>
            <h2 id={titleId}>{STR_CODE}</h2>
          </Said>
          <Pad zone={zone} digits={CODE_DIGITS} />
        </>
      );
    case "Instructions":
      return <Instructions zone={zone} home={home} jig={shown.jig} titleId={titleId} />;
    case "Shown":
      return <Message titleId={titleId} title={STR_SHOWN} text={STR_SHOWN_TEXT} />;
    case "AskTeacher":
      return <Message titleId={titleId} title={STR_ASK} text={STR_ASK_TEXT} />;
    case "Failed":
      return <Message titleId={titleId} title={STR_FAILED} text={STR_FAILED_TEXT} />;
    case "Delete":
      return <Delete zone={zone} home={home} jig={shown.jig} titleId={titleId} />;
    case "Link":
      return <Link home={home} token={shown.token} titleId={titleId} />;
  }
}

/** A window's title and what it says, with a button that reads both aloud. */
function Message(props: { readonly titleId: string; readonly title: string; readonly text: string }): JSX.Element {
  // The title may end with its own ! or ?
  const words = (): string => `${props.title}${/[!?]$/.test(props.title) ? "" : "."} ${props.text}`;
  return (
    <>
      <Said words={words}>
        <h2 id={props.titleId}>{props.title}</h2>
      </Said>
      <p>{props.text}</p>
    </>
  );
}

function Instructions(props: { readonly zone: KidZone; readonly home: Home; readonly jig: StudentGivenJig; readonly titleId: string }): JSX.Element {
  const { zone, home, jig } = props;
  return (
    <>
      <h2 id={props.titleId} dir="auto">
        {jig.title}
      </h2>
      <Show when={jig.instructions !== ""}>
        <p class={styles["instructions"]} dir="auto">
          {jig.instructions}
        </p>
      </Show>
      {/* The teacher's own voice, which may not say the same as the words. */}
      <Show when={jig.instructionsAudio} keyed>
        {(id) => <ListenButton audio={{ id, lib: "User" }} />}
      </Show>
      <Show when={jig.instructions !== ""}>
        <Speaker words={() => jig.instructions} />
      </Show>
      <button class={styles["button"]} type="button" disabled={zone.busy.signal()} ref={onCapture("click", () => startGiven(zone, home, jig.id))}>
        <Icon name="fa-solid fa-play" />
        {STR_PLAY}
      </button>
    </>
  );
}

function Delete(props: { readonly zone: KidZone; readonly home: Home; readonly jig: StudentJigSummary; readonly titleId: string }): JSX.Element {
  const { zone, home, jig } = props;
  return (
    <>
      <Said words={() => STR_DELETE_SPOKEN}>
        <h2 id={props.titleId}>{STR_DELETE_TITLE}</h2>
      </Said>
      <p dir="auto">{jig.title}</p>
      <p>{STR_DELETE_TEXT}</p>
      <button class={[styles["button"], styles["danger"]]} type="button" disabled={zone.busy.signal()} ref={onCapture("click", () => deleteMine(zone, home, jig.id))}>
        {STR_DELETE}
      </button>
    </>
  );
}

function copiedText(isCopied: boolean | null): string {
  if (isCopied === null) return "";
  return isCopied ? STR_COPIED : STR_NOT_COPIED;
}

function Link(props: { readonly home: Home; readonly token: FamilyToken; readonly titleId: string }): JSX.Element {
  const { home } = props;
  const url = familyUrl(props.token);
  const copy = (): void => {
    spawn(async () => {
      home.copied.set(await writeText(url));
    });
  };
  return (
    <>
      <Message titleId={props.titleId} title={STR_LINK} text={STR_LINK_TEXT} />
      <div class={styles["qr"]} role="img" aria-label={STR_QR} innerHTML={qrSvg(url)} />
      <button class={styles["button"]} type="button" ref={onCapture("click", copy)}>
        <Icon name="fa-regular fa-copy" />
        {STR_COPY}
      </button>
      <p role="status">{copiedText(home.copied.signal())}</p>
    </>
  );
}

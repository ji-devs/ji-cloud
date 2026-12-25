// The dialogs that say a plan does not include something and link to the plans, and the one for what no plan has yet.
//
// Owns: utils/src/paywall/dialog.rs. Consumers: every lib/paywall check that fails in the interface, ui/page-header.
// Cases: paywall-dialog.test.tsx.
import { render, type JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { onCapture } from "../../lib/listen";
import { routeToString } from "../../lib/routes";
import { ButtonRect } from "../button-rect/button-rect";
import { ImgUi } from "../img-ui/img-ui";
import { ModalDialog } from "../modal-dialog/modal-dialog";
import styles from "./paywall-dialog.module.css";

const STR_NO_THANKS = "No, thanks";
const STR_SEE_PLANS = "See our plans";
const STR_OK = "OK";

/** close: one OK button, as there is nothing to buy; limit: the plans and "No, thanks"; plans: the plans alone. */
type Actions = "close" | "limit" | "plans";

/** paywall::dialog_play. `msg` may have several lines; each becomes a paragraph. */
export function dialogPlay(msg: string): void {
  showDialog(msg, "paywall-popups/illustration-play.webp", "plans");
}

/** paywall::dialog_coming_soon: for something that no plan has yet. */
export function dialogComingSoon(msg: string): void {
  showDialog(msg, "paywall-popups/illustration-play.webp", "close");
}

/** paywall::dialog_premium */
export function dialogPremium(msg: string): void {
  showDialog(msg, "paywall-popups/illustration-premium.webp", "plans");
}

/** paywall::dialog_limit */
export function dialogLimit(msg: string): void {
  showDialog(msg, "paywall-popups/illustration-limit.webp", "limit");
}

/** paywall::dialog_image_theme */
export function dialogImageTheme(msg: string): void {
  showDialog(msg, "paywall-popups/illustration-image-theme.webp", "limit");
}

let closeOpen: (() => void) | undefined;

/** One at a time: another one takes the place of the one that is open. */
function showDialog(msg: string, img: string, actions: Actions): void {
  closeOpen?.();
  const container = document.createElement("div");
  document.body.appendChild(container);
  let dispose: (() => void) | undefined;
  const close = () => {
    dispose?.();
    container.remove();
    closeOpen = undefined;
  };
  closeOpen = close;
  dispose = render(() => <PaywallDialog msg={msg} img={img} actions={actions} onClose={close} />, container);
}

/** The lines without their indent; the callers' texts begin and end with an empty one. */
export function messageLines(msg: string): string[] {
  return msg
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "");
}

function PaywallDialog(props: { msg: string; img: string; actions: Actions; onClose: () => void }): JSX.Element {
  return (
    <ModalDialog onCancel={() => props.onClose()}>
      <div class={styles["dialog"]}>
        <ImgUi path={props.img} host={{ class: styles["image"] }} />
        <div>
          <For each={messageLines(props.msg)}>{(line) => <p class={styles["line"]}>{line}</p>}</For>
        </div>
        <div class={styles["actions"]}>
          <Show when={props.actions === "close"}>
            <ButtonRect kind="filled" color="blue" host={{ ref: onCapture("click", () => props.onClose()) }}>
              {STR_OK}
            </ButtonRect>
          </Show>
          <Show when={props.actions === "limit"}>
            <ButtonRect kind="text" color="blue" host={{ ref: onCapture("click", () => props.onClose()) }}>
              {STR_NO_THANKS}
            </ButtonRect>
          </Show>
          <Show when={props.actions !== "close"}>
            <ButtonRect kind="filled" color="blue" href={routeToString({ Home: { Pricing: "Individual" } })}>
              {STR_SEE_PLANS}
            </ButtonRect>
          </Show>
        </div>
      </div>
    </ModalDialog>
  );
}

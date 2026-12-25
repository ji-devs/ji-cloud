// The popup that asks a person without an account to sign up (frontend/apps/crates/entry/asset/play/src/jig/dom.rs:478-500).
// Consumers: jig-player. Cases: jig-player.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { onCapture } from "../../../../lib/listen";
import { DialogOverlay } from "../../../../ui/dialog-overlay/dialog-overlay";
import { FaButton } from "../../../../ui/fa-button/fa-button";
import { closePlayer } from "./actions";
import { HomeLoginBeforePlay } from "./home-login-before-play";
import { isInFrame } from "./in-frame";

export function LoginDialog(): JSX.Element {
  return (
    <DialogOverlay open={true} autoClose={false}>
      <HomeLoginBeforePlay
        close={
          <Show when={isInFrame()}>
            <FaButton icon="fa-solid fa-xmark" host={{ "data-slot": "close", ref: onCapture("click", closePlayer) }} />
          </Show>
        }
      />
    </DialogOverlay>
  );
}

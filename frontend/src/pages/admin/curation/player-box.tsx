// The cover with the button that opens the player, in the details of a JIG or playlist
// (frontend/apps/crates/entry/admin/src/{jig,playlist}_curation/details/dom/mod.rs).
// Consumers: the JIG and playlist details. Cases: curation.test.tsx.
import type { JSX } from "@solidjs/web";
import { createSignal, Show } from "solid-js";
import type { AssetId } from "../../../contract/index";
import { onCapture } from "../../../lib/listen";
import type { HostProps } from "../../../ui/host";
import { FaButton } from "../../../ui/fa-button/fa-button";
import { PlayerPopup } from "../../../ui/player-popup/player-popup";
import styles from "./player-box.module.css";

export interface PlayerBoxProps {
  assetId: AssetId;
  /** The picture under the button; `host` puts it there. */
  cover?: ((host: HostProps) => JSX.Element) | undefined;
}

export function PlayerBox(props: PlayerBoxProps): JSX.Element {
  const [isOpen, setIsOpen] = createSignal(false);
  return (
    <div class={styles["player"]}>
      {props.cover?.({ class: styles["inPlayer"] })}
      <FaButton icon="fa-duotone fa-circle-play" host={{ class: styles["playButton"], ref: onCapture("click", () => setIsOpen(true)) }} />
      <Show when={isOpen()}>
        <PlayerPopup assetId={props.assetId} onClose={() => setIsOpen(false)} host={{ class: styles["inPlayer"] }} />
      </Show>
    </div>
  );
}

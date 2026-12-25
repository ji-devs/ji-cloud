// "Type in the code your teacher gave you" (frontend/apps/crates/entry/kids/src/kidzone/dom.rs:110-135).
// Consumers: kid-zone-page. Cases: kidzone.test.tsx.
import type { JSX } from "@solidjs/web";
import { onCapture } from "../../../lib/listen";
import { imageUrl } from "../../../ui/kidzone/art";
import { Heading } from "./heading";
import { Icon } from "./icon";
import { Logo } from "./logo";
import { Said } from "./said";
import styles from "./styles.module.css";
import { CODE_DIGITS, openScanner, withError } from "./actions";
import peek from "./art/peek.png?inline";
import { Pad } from "./pad";
import type { KidZone } from "./state";

const STR_TITLE = "Type in the code your teacher gave you";
const STR_SPOKEN = "Type in the code your teacher gave you. Or scan your card.";
const STR_SCAN = "Scan my card";

export function CodeScreen(props: { readonly zone: KidZone }): JSX.Element {
  const { zone } = props;
  return (
    <main class={styles["start"]}>
      <Logo />
      <Said words={() => withError(zone, STR_SPOKEN)}>
        <Heading>{STR_TITLE}</Heading>
      </Said>
      <Pad zone={zone} digits={CODE_DIGITS} />
      <button class={styles["button"]} type="button" disabled={zone.busy.signal()} ref={onCapture("click", () => openScanner(zone))}>
        <Icon name="fa-regular fa-qrcode" />
        {STR_SCAN}
      </button>
      <img class={styles["peek"]} alt="" src={imageUrl(peek)} />
    </main>
  );
}

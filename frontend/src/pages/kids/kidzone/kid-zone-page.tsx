// KidZone, the student side of ClassMate, at /kids and /kids/<code>. One box takes class codes and play codes
// (frontend/apps/crates/entry/kids/src/kidzone/dom.rs:26-60).
//
// Owns: which screen is shown, and the scanner above it. Consumers: pages/kids/router.
// Cases: kidzone.test.tsx, home.test.tsx, scanner.test.tsx.
import type { JSX } from "@solidjs/web";
import { onWindowCapture } from "../../../lib/listen";
import { routedOnCleanup } from "../../../lib/routed";
import { PlayCodeView } from "../play-code/play-code";
import { StudioPage } from "../studio/studio";
import styles from "./styles.module.css";
import { Swap } from "./swap";
import { closeScanner, leave, resume, start } from "./actions";
import { CodeScreen } from "./code-screen";
import { HomeScreen } from "./home-screen";
import { NamesScreen } from "./names-screen";
import { PasswordScreen } from "./password-screen";
import { ScannerDialog } from "./scanner-dialog";
import { createKidZone, type KidZone, type Screen } from "./state";

export interface KidZonePageProps {
  /** The code in the address as it is written there, as in a class's QR code; null without one. Read once. */
  code: string | null;
  /** Hands out the secret of a student's own QR code, once. */
  takeCard: () => string | null;
}

export function KidZonePage(props: KidZonePageProps): JSX.Element {
  const zone = createKidZone();
  const touch = (): void => {
    zone.lastActive = Date.now();
  };
  onWindowCapture("pointerdown", touch);
  onWindowCapture("keydown", touch);
  routedOnCleanup(() => leave(zone));
  start(zone, props.code, props.takeCard());
  return (
    <div class={styles["host"]}>
      <Swap value={zone.screen.signal()}>{(screen) => <ScreenView zone={zone} screen={screen} />}</Swap>
      <Swap value={zone.scanner.signal()}>{(scanner) => <ScannerDialog scanner={scanner} onClose={() => closeScanner(zone)} />}</Swap>
    </div>
  );
}

function ScreenView(props: { /** Both read once. */ readonly zone: KidZone; readonly screen: Screen }): JSX.Element {
  const { zone, screen } = props;
  switch (screen.kind) {
    case "Loading":
      // Legacy behavior: the bar has no name for screen readers
      // (frontend/apps/crates/entry/kids/src/kidzone/dom.rs:41-44, PB-Q-kids-kidzone-15).
      return (
        <main class={styles["start"]}>
          <progress />
        </main>
      );
    case "Code":
      return <CodeScreen zone={zone} />;
    case "Name":
      return <NamesScreen zone={zone} door={screen.door} />;
    case "Password":
      return <PasswordScreen zone={zone} door={screen.door} student={screen.student} />;
    case "Home":
      return <HomeScreen zone={zone} home={screen.home} />;
    case "Studio":
      return <StudioPage studio={screen.studio} />;
    case "Play":
      return <PlayCodeView play={screen.play} onClose={() => resume(zone)} />;
  }
}

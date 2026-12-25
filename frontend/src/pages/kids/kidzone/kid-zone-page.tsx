// KidZone, the student side of ClassMate, at /kids and /kids/<code>. One box takes class codes and play codes
// (frontend/apps/crates/entry/kids/src/kidzone/dom.rs:26-60).
//
// Owns: which screen is shown, and the scanner above it. Consumers: pages/kids/router.
// Cases: kidzone.test.tsx, home.test.tsx, scanner.test.tsx.
import type { JSX } from "@solidjs/web";
import { onCapture, onWindowCapture } from "../../../lib/listen";
import { routedOnCleanup } from "../../../lib/routed";
import { PlayCodeView } from "../play-code/play-code";
import { StudioPage } from "../studio/studio";
import styles from "./styles.module.css";
import { Swap } from "./swap";
import { closeScanner, leave, resume, start } from "./actions";
import { CodeScreen } from "./code-screen";
import { Heading } from "./heading";
import { HomeScreen } from "./home-screen";
import { Icon } from "./icon";
import { Logo } from "./logo";
import { NamesScreen } from "./names-screen";
import { PasswordScreen } from "./password-screen";
import { Said } from "./said";
import { ScannerDialog } from "./scanner-dialog";
import { createKidZone, type KidZone, type Screen } from "./state";

const STR_LOADING = "Loading";
const STR_FAILED = "That didn’t work";
const STR_FAILED_TEXT = "Check the internet and try again.";
const STR_TRY_AGAIN = "Try again";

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
      return (
        <main class={styles["start"]}>
          <progress aria-label={STR_LOADING} />
        </main>
      );
    case "Failed":
      return <FailedScreen onRetry={() => resume(zone)} />;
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

function FailedScreen(props: { readonly onRetry: () => void }): JSX.Element {
  return (
    <main class={styles["start"]}>
      <Logo />
      <Said words={() => `${STR_FAILED}. ${STR_FAILED_TEXT}`}>
        <Heading>{STR_FAILED}</Heading>
      </Said>
      <p>{STR_FAILED_TEXT}</p>
      <button class={styles["button"]} type="button" ref={onCapture("click", () => props.onRetry())}>
        <Icon name="fa-solid fa-arrow-rotate-right" />
        {STR_TRY_AGAIN}
      </button>
    </main>
  );
}

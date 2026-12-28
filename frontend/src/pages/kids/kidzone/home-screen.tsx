// The page of a signed-in student (frontend/apps/crates/entry/kids/src/kidzone/home.rs:206-281).
// Consumers: kid-zone-page. Cases: home.test.tsx.
import type { JSX } from "@solidjs/web";
import { createUniqueId } from "solid-js";
import { onCapture } from "../../../lib/listen";
import { characterUrl } from "../../../ui/kidzone/art";
import { StudentJigPlayer } from "../../../ui/kidzone/student-jig-player";
import { Said } from "./said";
import styles from "./styles.module.css";
import { Swap } from "./swap";
import { clear, signOut } from "./actions";
import { GivenJigs } from "./given-jigs";
import { HomeDialog } from "./home-dialog";
import { MyJigs } from "./my-jigs";
import type { Home, KidZone } from "./state";
import { TopBar } from "./top-bar";

const STR_HI = "Hi ";
const STR_SIGN_OUT = "Sign out";
const STR_FROM_TEACHER = "Play: JIGs from my teacher";
const STR_FROM_TEACHER_SPOKEN = "Here are JIGs from your teacher. Tap Play to start one.";
const STR_HAVE_CODE = "I have a JIG code";

export interface HomeScreenProps {
  /** Both read once. */
  zone: KidZone;
  home: Home;
}

export function HomeScreen(props: HomeScreenProps): JSX.Element {
  const { zone, home } = props;
  const { me } = home;
  const titleId = createUniqueId();
  const typeCode = (): void => {
    clear(zone);
    home.window.set({ kind: "Code" });
  };
  return (
    <main class={styles["zone"]}>
      <TopBar className={me.className}>
        <div class={styles["hi"]}>
          <img alt="" src={characterUrl(me.character)} />
          <h1>
            {STR_HI}
            <bdi>{me.name}</bdi>
          </h1>
          <button type="button" ref={onCapture("click", () => signOut(zone))}>
            {STR_SIGN_OUT}
          </button>
        </div>
      </TopBar>
      <section class={styles["wide"]} aria-labelledby={titleId}>
        <div class={styles["section"]}>
          <Said words={() => STR_FROM_TEACHER_SPOKEN}>
            <h2 id={titleId}>{STR_FROM_TEACHER}</h2>
          </Said>
          <button class={styles["pill"]} type="button" ref={onCapture("click", typeCode)}>
            {STR_HAVE_CODE}
          </button>
        </div>
        <GivenJigs zone={zone} home={home} />
      </section>
      <MyJigs zone={zone} home={home} />
      <Swap value={home.window.signal()}>
        {(shown) =>
          shown.kind === "Play" ? (
            <StudentJigPlayer id={shown.id} playUrl={shown.play.url} onClose={() => home.window.set(null)} />
          ) : (
            <HomeDialog zone={zone} home={home} shown={shown} />
          )
        }
      </Swap>
    </main>
  );
}

// The JIGs from the teacher (frontend/apps/crates/entry/kids/src/kidzone/home.rs:254-273,452-497).
// Consumers: home-screen. Cases: home.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { StudentGivenJig } from "../../../contract/index";
import { onCapture } from "../../../lib/listen";
import { ModuleThumbnail } from "../../../ui/module-thumbnail/module-thumbnail";
import styles from "./styles.module.css";
import { loadGiven, openGiven } from "./home-actions";
import type { HomeScreenProps } from "./home-screen";
import { LoadFailed } from "./load-failed";

const STR_LOADING = "Loading";
const STR_NONE = "No JIGs yet. Your teacher will put some here.";
const STR_PLAYED = "✓ Played";
const STR_NEW = "New";
const STR_PLAY = "Play";
const STR_PLAY_AGAIN = "Play again";

export function GivenJigs(props: HomeScreenProps): JSX.Element {
  const { zone, home } = props;
  return (
    <Show when={home.given.signal()} keyed fallback={<progress aria-label={STR_LOADING} />}>
      {(given) => {
        if (!given.ok) return <LoadFailed onRetry={() => loadGiven(zone, home)} />;
        if (given.value.length === 0) return <p class={styles["message"]}>{STR_NONE}</p>;
        return (
          <ul class={styles["jigs"]}>
            <For each={given.value}>{(jig) => <GivenJig zone={zone} home={home} jig={jig} />}</For>
          </ul>
        );
      }}
    </Show>
  );
}

function GivenJig(props: HomeScreenProps & { readonly jig: StudentGivenJig }): JSX.Element {
  const { zone, home, jig } = props;
  const play = (): void => openGiven(zone, home, jig);
  return (
    <li>
      {/* The button under it does the same, so this one is only for pointers. */}
      <button class={styles["picture"]} type="button" tabindex="-1" aria-hidden="true" ref={onCapture("click", play)}>
        <ModuleThumbnail assetId={{ jigId: jig.jig.id }} module={jig.jig.module} fallback="Asset" draftOrLive="live" />
      </button>
      <h3 dir="auto">{jig.title}</h3>
      <p class={[styles["status"], jig.played ? undefined : styles["new"]]}>{jig.played ? STR_PLAYED : STR_NEW}</p>
      <button class={styles["button"]} type="button" aria-label={`${STR_PLAY} ${jig.title}`} disabled={zone.busy.signal()} ref={onCapture("click", play)}>
        {jig.played ? STR_PLAY_AGAIN : STR_PLAY}
      </button>
    </li>
  );
}

// ClassMate for teachers: its home, the KidZones (classes) and one KidZone, with the window, the players and the toast on
// top (frontend/apps/crates/entry/classroom/src/kidzones/dom.rs:24-61). The router makes a new one for every URL.
//
// Consumers: pages/classroom/router. Cases: kidzones.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { emitted, routedMemo } from "../../../lib/routed";
import { StudentJigPlayer } from "../../../ui/kidzone/student-jig-player";
import { PlayerPopup } from "../../../ui/player-popup/player-popup";
import { refresh } from "./actions";
import { ClassList } from "./class-list";
import { ClassPage } from "./class-page";
import { stopWatching } from "./creation-actions";
import { Home } from "./home";
import styles from "./kidzones.module.css";
import { Toast } from "./parts/toast";
import { createKidZonesState, type KidZonesPage } from "./state";
import { WindowFrame } from "./windows/window-frame";

export interface KidZonesProps {
  /** Read once. */
  page: KidZonesPage;
}

export function KidZones(props: KidZonesProps): JSX.Element {
  const { page } = props;
  const state = createKidZonesState(page);
  refresh(state, true);
  // Inside the window when one is open: nothing outside it can be used.
  // Legacy behavior: Escape while a JIG plays in a window closes the window, and the player starts again on the page
  // (frontend/apps/crates/entry/classroom/src/kidzones/dom.rs:44-52, PB-Q-classroom-kidzones-15).
  const playing = routedMemo(() => (state.dialog.signal() === undefined ? state.playing.signal() : undefined));
  return (
    <div class={styles["host"]} data-component="KidZones">
      {page === "Home" ? <Home /> : page === "List" ? <ClassList state={state} /> : <ClassPage state={state} />}
      <Show when={state.dialog.signal()} keyed>
        {(dialog) => <WindowFrame state={state} dialog={dialog} />}
      </Show>
      <Show when={emitted(playing)} keyed>
        {(jigId) => <PlayerPopup assetId={{ jigId }} onClose={() => state.playing.set(undefined)} />}
      </Show>
      <Show when={typeof page === "string" ? undefined : state.watching.signal()} keyed>
        {(watching) => (
          <StudentJigPlayer
            id={watching.creation.id}
            playUrl={watching.playUrl}
            onClose={() => {
              if (typeof page !== "string") stopWatching(state, page.classId, watching);
            }}
          />
        )}
      </Show>
      <Toast state={state} />
    </div>
  );
}

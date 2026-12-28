// The Dig Site player's view: the landscape with the site in it, and over it the start screen, the tools, the card of a
// find, or the end.
//
// Consumers: ../index.ts (the kind's View). Cases: ../player.test.tsx.
import type { JSX } from "@solidjs/web";
import { Match, Show, Switch, untrack } from "solid-js";
import { createMutable } from "../../../../../lib/mutable";
import { routedEffect, routedOnCleanup, routedOnSettled } from "../../../../../lib/routed";
import { isScreenshotUrl } from "../../../../../lib/screenshot";
import { scenePreviewUrl } from "../../common/models";
import type { Base } from "../base";
import { begin, dispose, openSite } from "../game/state";
import { Board } from "./board";
import { EndCard } from "./end-card";
import { FindsTray } from "./finds-tray";
import { Hud } from "./hud";
import { InfoCard } from "./info-card";
import { StartScreen } from "./start-screen";
import { ToolBelt } from "./tool-belt";
import styles from "./view.module.css";

export function DigSiteView(props: { readonly base: Base }): JSX.Element {
  const { game, playPhase } = untrack(() => props.base);
  /** Counts up each time the squares are at other places on the screen. */
  const layout = createMutable(0);
  let stage: HTMLElement | undefined;
  let isBegun = false;
  routedOnSettled(() => {
    if (stage !== undefined && !isScreenshotUrl()) void openSite(game, stage, () => layout.set(layout.get() + 1));
  });
  routedOnCleanup(() => dispose(game));
  routedEffect(
    () => playPhase.signal(),
    (phase) => {
      if (phase !== "Playing" || isBegun) return;
      isBegun = true;
      begin(game);
    },
  );
  const screen = () => game.screen.signal();
  const card = () => {
    const now = screen();
    return now.kind === "card" ? now : undefined;
  };
  return (
    <div class={styles["site"]} data-testid="digSite.stage" data-screen={screen().kind} data-flat={game.isReady.signal() && game.scene.signal() === null ? "true" : "false"}>
      <div class={styles["still"]} style={{ "background-image": `url("${scenePreviewUrl(game.period.landscape)}")` }} />
      <div class={styles["scene"]} ref={(element) => { stage = element; }} />
      <div class={styles["shade"]} />
      <Show when={screen().kind !== "start" && screen().kind !== "entering"}>
        <div class={styles["play"]} inert={screen().kind !== "dig"}>
          <Board game={game} layout={layout} />
          <Hud game={game} />
          <ToolBelt game={game} />
          <FindsTray game={game} />
        </div>
      </Show>
      <Switch>
        <Match when={screen().kind === "start"}>
          <StartScreen game={game} />
        </Match>
        <Match when={card()} keyed>
          {({ find }) => <InfoCard game={game} find={find} />}
        </Match>
        <Match when={screen().kind === "end" || screen().kind === "burying"}>
          <EndCard game={game} />
        </Match>
      </Switch>
    </div>
  );
}

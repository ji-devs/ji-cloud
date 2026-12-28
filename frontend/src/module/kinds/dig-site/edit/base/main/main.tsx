// The stage of the editor: the periods to choose from, the set of artifacts, or a plan of the site. The preview step plays
// the activity itself.
//
// Consumers: ../../state.ts. Cases: ../../editor.test.tsx.
import type { JSX } from "@solidjs/web";
import { Match, Switch, untrack } from "solid-js";
import type { Base } from "../state";
import { ArtifactGrid } from "./artifact-grid";
import styles from "./main.module.css";
import { PeriodChoice } from "./period-choice";
import { SitePlan } from "./site-plan";

export interface MainProps {
  /** Read once. */
  readonly base: Base;
}

export function Main(props: MainProps): JSX.Element {
  const base = untrack(() => props.base);
  return (
    <Switch>
      <Match when={base.step.signal() === "One"}>
        <div class={styles["main"]}>
          <PeriodChoice base={base} />
        </div>
      </Match>
      <Match when={base.step.signal() === "Two"}>
        <div class={styles["main"]}>
          <ArtifactGrid base={base} />
        </div>
      </Match>
      <Match when={base.step.signal() === "Three"}>
        <div class={styles["main"]}>
          <SitePlan base={base} />
        </div>
      </Match>
    </Switch>
  );
}

/** render_bg: the stage has its own color. */
export function MainBackground(): JSX.Element {
  return null;
}

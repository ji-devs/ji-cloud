// The layout of a Card Quiz round: the target card above the row of options.
//
// Owns: elements/src/module/card-quiz/_common/main/container.ts.
// Consumers: kinds/card-quiz/play/base/game, kinds/card-quiz/edit/settings/main.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import styles from "./card-quiz-main.module.css";

export interface CardQuizMainProps {
  readonly target?: JSX.Element;
  readonly options?: JSX.Element;
  readonly host?: HostProps;
}

export function CardQuizMain(props: CardQuizMainProps): JSX.Element {
  const root = hostAttrs("CardQuizMain", styles["host"], () => props.host);
  return (
    <span {...root}>
      <section class={styles["section"]}>
        <div class={styles["target"]}>{props.target}</div>
        <div class={styles["options"]}>{props.options}</div>
      </section>
    </span>
  );
}

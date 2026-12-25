// The Memory player's view: background, found pairs and board.
//
// Owns: entry/module/memory/play/src/base/dom.rs. The "Good job!" element of the old elements
// (elements/src/module/memory/play/ending.ts, PB-Q-memory-31) is on no page and has no counterpart.
// Consumers: index.ts (the kind's View). Cases: base.test.tsx.
import type { JSX } from "@solidjs/web";
import { SingleBackground } from "../../../../systems/backgrounds/backgrounds";
import styles from "./base.module.css";
import { MemoryContainer } from "./memory-container";
import { Sidebar } from "./sidebar/sidebar";
import { Stage } from "./stage/stage";
import type { Base } from "./state";

export function MemoryView(props: { readonly base: Base }): JSX.Element {
  return (
    <span class={styles["contents"]} data-slot="main">
      <MemoryContainer
        bg={<SingleBackground background={props.base.background} themeId={props.base.themeId} host={{ "data-slot": "bg", "data-testid": "memory.background" }} />}
        main={<Stage state={props.base} />}
        sidebar={<Sidebar state={props.base} />}
      />
    </span>
  );
}

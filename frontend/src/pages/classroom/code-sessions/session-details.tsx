// The results of one activity in an open row of the sessions table
// (frontend/apps/crates/entry/classroom/src/codes/jig_code_sessions/dom.rs render_session and modules/*.rs).
//
// Consumers: sessions-table. Cases: code-sessions.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { MediaLibrary } from "../../../contract/index";
import { FaIcon } from "../../../ui/fa-icon/fa-icon";
import { ImgJi } from "../../../ui/img-ji/img-ji";
import type { Answer, ResultBlock, ResultItem } from "./results";
import styles from "./session-details.module.css";

const STR_ROUND = "Round ";
const STR_UPDATED_SINCE = "Updated since";
const STR_UPDATED_SINCE_TITLE = "This JIG was updated since this student played it. Some data might have changed since.";

/** MediaLibrary::to_str. */
const LIBRARY_ID = { Global: "global", User: "user", Web: "web" } as const satisfies Record<MediaLibrary, string>;

export interface SessionDetailsProps {
  blocks: readonly ResultBlock[];
  isUpdatedSince: boolean;
}

export function SessionDetails(props: SessionDetailsProps): JSX.Element {
  return (
    <div>
      <Show when={props.isUpdatedSince}>
        <span class={styles["updatedSince"]} data-slot="updated-since" title={STR_UPDATED_SINCE_TITLE}>
          {STR_UPDATED_SINCE}
          <FaIcon icon="fa-regular fa-circle-info" host={{ class: styles["updatedIcon"] }} />
        </span>
      </Show>
      <For each={props.blocks}>{(block) => <Block block={block} />}</For>
    </div>
  );
}

function Block(props: { block: ResultBlock }): JSX.Element {
  const { round, items } = props.block;
  if (round === undefined) {
    return (
      <div data-slot="wrapper">
        <For each={items}>{(item) => <Item item={item} class={styles["item"]} />}</For>
      </div>
    );
  }
  return (
    <div data-slot="wrapper">
      <h4 class={styles["roundTitle"]}>
        {STR_ROUND}
        {String(round)}
      </h4>
      <div class={styles["roundItems"]}>
        <For each={items}>{(item) => <Item item={item} class={styles["roundItem"]} />}</For>
      </div>
    </div>
  );
}

function Item(props: { item: ResultItem; class: string | undefined }): JSX.Element {
  const { answer, figures } = props.item;
  return (
    <div class={props.class}>
      <Show when={answer}>{(shown) => <div dir={shown().kind === "label" ? "auto" : undefined}>{answerView(shown())}</div>}</Show>
      <For each={figures}>
        {({ label, value }) => (
          <p class={styles["text"]}>
            {label}
            <strong>{value}</strong>
          </p>
        )}
      </For>
    </div>
  );
}

function answerView(answer: Answer): JSX.Element {
  switch (answer.kind) {
    case "text":
    case "label":
      return answer.text;
    case "lines":
      return <For each={answer.lines}>{(line) => <div dir="auto">{line}</div>}</For>;
    case "paragraph":
      return <p class={styles["text"]}>{answer.text}</p>;
    case "image":
      return <ImgJi id={answer.image.id} lib={LIBRARY_ID[answer.image.lib]} host={{ class: styles["image"] }} />;
    case "empty":
      return undefined;
  }
}

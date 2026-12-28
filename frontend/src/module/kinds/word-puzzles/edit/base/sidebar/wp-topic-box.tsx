// "What is this about?": the topic, the age, the language and the number of words.
//
// Owns: wp-topic-box in elements/src/module/word-puzzles/edit/sidebar.ts. Consumers: ./content.tsx.
// Cases: ./sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { createUniqueId, For } from "solid-js";
import { DIR_AUTO } from "../../../../../../ui/direction";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import { AGE_BAND_ID, AGE_BAND_LABEL, AGE_BANDS, MAX_TOPIC_CHARS } from "../../../../../../lib/module-body/word-puzzles/domain";
import { emitted, routedMemo } from "../../../../../../lib/routed";
import { WpOption } from "../../../components/wp-option";
import { WORD_COUNTS } from "../../../config";
import styles from "./wp-topic-box.module.css";

const STR_TITLE = "What is this about?";
const STR_PLACEHOLDER = "Topic, e.g. Shabbat table";
const STR_AGE = "Age or level";
const STR_LANGUAGE = "Language";
const STR_COUNT = "Number of words";
const AGES = AGE_BANDS.map((band) => ({ value: AGE_BAND_ID[band], label: `Ages ${AGE_BAND_LABEL[band]}` }));
const LANGUAGES = [
  { value: "en", label: "English" },
  { value: "he", label: "Hebrew" },
];

export interface WpTopicBoxProps {
  readonly topic: string;
  /** "4-6", "7-9" or "10-13". */
  readonly age: string;
  /** "en" or "he". */
  readonly language: string;
  readonly count: number;
  /** The box was left with another text, or Enter was pressed: both, when Enter follows typing. */
  readonly onTopic: (text: string) => void;
  readonly onAge: (id: string) => void;
  readonly onLanguage: (code: string) => void;
  readonly onCount: (count: number) => void;
  readonly host?: HostProps;
}

export function WpTopicBox(props: WpTopicBoxProps): JSX.Element {
  const root = hostAttrs("WpTopicBox", styles["host"], () => props.host);
  const [titleId, countId] = [createUniqueId(), createUniqueId()];
  // Only another text is written to the box: the spaces typed around the same topic stay when the age or the language changes.
  const topic = routedMemo(() => props.topic);
  return (
    <span {...root}>
      <span class={styles["title"]} id={titleId}>
        {STR_TITLE}
      </span>
      <input
        class={[styles["input"], styles["topic"]]}
        type="text"
        form=""
        data-shadow
        aria-labelledby={titleId}
        placeholder={STR_PLACEHOLDER}
        dir={DIR_AUTO}
        maxlength={MAX_TOPIC_CHARS}
        value={emitted(topic)}
        onChange={(event) => props.onTopic(event.currentTarget.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") props.onTopic(event.currentTarget.value);
        }}
      />
      <div class={styles["two"]}>
        <select class={styles["select"]} form="" data-shadow aria-label={STR_AGE} onChange={(event) => props.onAge(event.currentTarget.value)}>
          <For each={AGES}>
            {({ value, label }) => (
              <WpOption value={value} selected={value === props.age}>
                {label}
              </WpOption>
            )}
          </For>
        </select>
        <select class={styles["select"]} form="" data-shadow aria-label={STR_LANGUAGE} onChange={(event) => props.onLanguage(event.currentTarget.value)}>
          <For each={LANGUAGES}>
            {({ value, label }) => (
              <WpOption value={value} selected={value === props.language}>
                {label}
              </WpOption>
            )}
          </For>
        </select>
      </div>
      <div class={styles["count"]}>
        <label for={countId}>{STR_COUNT}</label>
        <select id={countId} class={styles["select"]} form="" data-shadow onChange={(event) => props.onCount(Number(event.currentTarget.value))}>
          <For each={WORD_COUNTS}>
            {(count) => (
              <WpOption value={count} selected={count === props.count}>
                {count}
              </WpOption>
            )}
          </For>
        </select>
      </div>
    </span>
  );
}

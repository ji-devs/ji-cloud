// "Write clues in": English or Hebrew, for the clues of Hebrew words.
//
// Consumers: ./content.tsx. Cases: ./sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import type { WordLanguage } from "../../../../../../contract/index";
import styles from "./wp-clue-language.module.css";
import { WpSegmented, type SegmentedOption } from "./wp-segmented";

const STR_LABEL = "Write clues in";
const LANGUAGES: readonly SegmentedOption<WordLanguage>[] = [
  { value: "English", label: "English" },
  { value: "Hebrew", label: "Hebrew" },
];

export interface WpClueLanguageProps {
  readonly value: WordLanguage;
  readonly onSelect: (language: WordLanguage) => void;
}

export function WpClueLanguage(props: WpClueLanguageProps): JSX.Element {
  return (
    <div class={styles["root"]}>
      <span aria-hidden="true">{STR_LABEL}</span>
      <WpSegmented label={STR_LABEL} options={LANGUAGES} value={props.value} onSelect={(language) => props.onSelect(language)} host={{ class: styles["choice"] }} />
    </div>
  );
}

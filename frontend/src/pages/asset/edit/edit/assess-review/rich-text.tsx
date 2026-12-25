// Text with **bold** parts (elements/src/entry/asset/ai-creator/styles.ts, richText).
// Consumers: question-bank-page.tsx, build-card.tsx and message.tsx of pages/asset/edit/ai-creator.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";

export interface RichTextProps {
  readonly text: string;
}

export function RichText(props: RichTextProps): JSX.Element {
  return (
    <For each={props.text.split("**")} keyed={false}>
      {(part, index) => (
        <Show when={index % 2 === 1} fallback={<>{part()}</>}>
          <strong>{part()}</strong>
        </Show>
      )}
    </For>
  );
}

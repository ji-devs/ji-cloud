// One mode of the choose page: its name and a picture, which changes while the pointer is over the option.
//
// Owns: elements/src/module/_common/edit/widgets/choose-mode/option.ts. The children are shown in place of the pictures once the
// main picture failed to load; without children the broken picture stays.
// Consumers: choose.tsx. Cases: choose.test.tsx.
import type { JSX } from "@solidjs/web";
import { createSignal, Show } from "solid-js";
import { hostAttrs, type HostProps } from "../../../../../ui/host";
import { ImgUi } from "../../../../../ui/img-ui/img-ui";
import styles from "./choose-mode-option.module.css";

export interface ChooseModeOptionProps {
  /** The kind's kebab-case id. */
  readonly module: string;
  readonly mode: string;
  readonly label: string;
  /** Whether the children are something to show. */
  readonly hasFallback: boolean;
  readonly children?: JSX.Element;
  readonly host?: HostProps | undefined;
}

export function ChooseModeOption(props: ChooseModeOptionProps): JSX.Element {
  const [hover, setHover] = createSignal(false);
  const [failed, setFailed] = createSignal(false);
  const image = (suffix: string): string => `module/${props.module}/edit/choose/${props.mode}${suffix}.png`;
  const root = hostAttrs("ChooseModeOption", styles["host"], () => props.host);
  return (
    <span
      {...root}
      data-hover={hover() ? "" : undefined}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      <section class={styles["section"]}>
        <div class={styles["label"]}>{props.label}</div>
        <Show when={!failed()} fallback={<div class={styles["fallback"]}>{props.children}</div>}>
          <ImgUi
            path={image("")}
            onImageError={() => {
              if (props.hasFallback) setFailed(true);
            }}
            host={{ class: [styles["image"], hover() ? styles["hidden"] : undefined] }}
          />
          <ImgUi path={image("-hover")} host={{ class: [styles["image"], hover() ? undefined : styles["hidden"]] }} />
        </Show>
      </section>
    </span>
  );
}

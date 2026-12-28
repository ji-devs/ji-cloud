// "The assistant is at work": its mark (a four-point spark), the words, and three dots. Consumers: image-ai-edit-canvas
// (large, in a pill) and image-ai-edit-bubble. The rules are those both old elements had (ai-edit-parts.ts:308-396,
// ai-edit-canvas.ts:82-179).
import type { JSX } from "@solidjs/web";
import styles from "./working.module.css";

export interface WorkingProps {
  isLarge?: boolean | undefined;
  /** The words, one element. */
  children?: JSX.Element;
}

export function Working(props: WorkingProps): JSX.Element {
  const size = (): number => (props.isLarge === true ? 22 : 16);
  const large = (): Record<string, boolean> => ({ [styles["large"] ?? ""]: props.isLarge === true });
  return (
    <>
      <span class={[styles["mark"], large()]} aria-hidden="true">
        <span class={styles["spark"]}>
          <svg width={size()} height={size()} viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2c.5 4.6 2.4 7.1 7 8.6-4.6 1.5-6.5 4-7 8.4-.5-4.4-2.4-6.9-7-8.4 4.6-1.5 6.5-4 7-8.6z" />
            <path d="M19 15c.2 1.6.9 2.5 2.5 3-1.6.5-2.3 1.4-2.5 3-.2-1.6-.9-2.5-2.5-3 1.6-.5 2.3-1.4 2.5-3z" opacity=".7" />
          </svg>
        </span>
      </span>
      {props.children}
      <span class={[styles["dots"], large()]} aria-hidden="true">
        <span class={styles["dot"]} />
        <span class={[styles["dot"], styles["second"]]} />
        <span class={[styles["dot"], styles["third"]]} />
      </span>
    </>
  );
}

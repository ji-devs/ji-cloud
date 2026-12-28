// A small search field with a submit button (elements/src/core/inputs/composed/search.ts). Consumers: image search,
// admin tables, asset search.
import type { JSX } from "@solidjs/web";
import { elementProperty } from "../element-property";
import { FaIcon } from "../fa-icon/fa-icon";
import { hostAttrs, type HostProps } from "../host";
import styles from "./input-search.module.css";

export interface InputSearchProps {
  placeholder?: string | undefined;
  /** The initial text: it is the input's value attribute, so what the user typed stays when it changes. */
  value?: string | undefined;
  /** Enter or the button. */
  onSearch?: ((detail: { query: string }) => void) | undefined;
  /** data-testid of the <input>. */
  testId?: string | undefined;
  host?: HostProps | undefined;
}

export function InputSearch(props: InputSearchProps): JSX.Element {
  const root = hostAttrs("InputSearch", styles["host"], () => props.host);
  const text = elementProperty(() => props.value ?? "");
  let input: HTMLInputElement | undefined;
  const onSubmit = (event: Event): void => {
    event.preventDefault();
    if (input === undefined) return;
    const query = input.value;
    text.setNeq(query);
    props.onSearch?.({ query });
  };
  return (
    <span {...root}>
      <form data-shadow class={styles["wrapper"]} onSubmit={onSubmit}>
        <input data-shadow ref={(element) => { input = element; }} class={styles["input"]} type="search" defaultValue={text.signal()} placeholder={props.placeholder ?? ""} data-testid={props.testId} />
        <button class={styles["button"]} type="submit">
          <FaIcon icon="fa-regular fa-magnifying-glass" host={{ class: styles["icon"] }} />
        </button>
      </form>
    </span>
  );
}

// A password field with an eye icon that shows the text (elements/src/core/inputs/composed/password.ts). Consumers:
// login, registration, settings.
import type { JSX } from "@solidjs/web";
import { createMutable } from "../../lib/mutable";
import { elementProperty } from "../element-property";
import { hostAttrs, type HostProps } from "../host";
import { ImgUi } from "../img-ui/img-ui";
import { InputWrapper } from "../input-wrapper/input-wrapper";
import styles from "./input-password.module.css";

export interface InputPasswordProps {
  label?: string | undefined;
  /** The initial text: it is the input's value attribute, so what the user typed stays when it changes. */
  value?: string | undefined;
  error?: boolean | undefined;
  placeholder?: string | undefined;
  hint?: string | undefined;
  autocomplete?: string | undefined;
  onInput?: ((detail: { value: string }) => void) | undefined;
  onChange?: ((detail: { value: string }) => void) | undefined;
  /** data-testid of the <input>. */
  testId?: string | undefined;
  host?: HostProps | undefined;
}

export function InputPassword(props: InputPasswordProps): JSX.Element {
  const root = hostAttrs("InputPassword", styles["host"], () => props.host);
  const visible = createMutable(false);
  const text = elementProperty(() => props.value ?? "");
  const onInput = (event: { readonly currentTarget: HTMLInputElement }): void => {
    const { value } = event.currentTarget;
    text.setNeq(value);
    props.onInput?.({ value });
  };
  const onChange = (event: { readonly currentTarget: HTMLInputElement }): void => {
    const { value } = event.currentTarget;
    text.setNeq(value);
    props.onChange?.({ value });
  };
  return (
    <span {...root}>
      <InputWrapper
        label={props.label}
        error={props.error}
        hint={props.hint}
        icon={
          <ImgUi
            path={`core/inputs/eye-${visible.signal() ? "open" : "closed"}.svg`}
            host={{ "data-slot": "icon", onClick: () => visible.set(!visible.get()) }}
          />
        }
      >
        <input
          data-shadow
          form=""
          placeholder={props.placeholder ?? ""}
          defaultValue={text.signal()}
          type={visible.signal() ? "text" : "password"}
          autocomplete={props.autocomplete ?? "current-password"}
          onInput={onInput}
          onChange={onChange}
          data-testid={props.testId}
        />
      </InputWrapper>
    </span>
  );
}

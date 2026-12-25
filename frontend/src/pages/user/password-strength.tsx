// The colored bar of the new password's strength, and its name (elements/src/entry/user/register/widgets/
// password-strength.ts; the name is the strengthText of register/pages/start.ts and password/pages/reset.ts).
// Consumers: registration, password reset.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../ui/host";
import type { StrengthName } from "./password-handler";
import styles from "./password-strength.module.css";

export const STR_STRENGTH: Readonly<Record<StrengthName, string>> = { none: "", weak: "Weak", average: "Average", strong: "Strong" };

export function PasswordStrength(props: { readonly strength: StrengthName; readonly host?: HostProps }): JSX.Element {
  const root = hostAttrs("PasswordStrength", styles["host"], () => props.host);
  return (
    <span {...root}>
      <div class={[styles["wrapper"], styles[props.strength]]} />
    </span>
  );
}

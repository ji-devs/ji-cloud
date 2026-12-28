// The dashed box with "Upload image" (elements/src/entry/admin/images/add/buttons/add.ts). Consumer: add.tsx.
import type { JSX } from "@solidjs/web";
import { ButtonRectIcon } from "../../../../ui/button-rect-icon/button-rect-icon";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import styles from "./button-add.module.css";

const STR_UPLOAD = "Upload image";

export function ButtonAdd(props: { host?: HostProps | undefined }): JSX.Element {
  const root = hostAttrs("ButtonAdd", undefined, () => props.host);
  return (
    <span {...root}>
      <section class={styles["box"]}>
        <div class={styles["innerDash"]}>
          <ButtonRectIcon size="medium" color="blue" iconBefore="plus">{STR_UPLOAD}</ButtonRectIcon>
        </div>
      </section>
    </span>
  );
}

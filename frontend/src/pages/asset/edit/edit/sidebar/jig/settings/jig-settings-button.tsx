// A line of the JIG settings popup that opens a further page
// (elements/src/entry/asset/edit/sidebar/settings/jig-settings-button.ts). Consumer: jig-settings-main.tsx.
import type { JSX } from "@solidjs/web";
import { FaIcon } from "../../../../../../../ui/fa-icon/fa-icon";
import { hostAttrs, type HostProps } from "../../../../../../../ui/host";
import { ImgUi } from "../../../../../../../ui/img-ui/img-ui";
import styles from "./jig-settings-button.module.css";

export type JigSettingsButtonKind = "theme" | "background" | "feedback";

const STR_LABEL: Readonly<Record<JigSettingsButtonKind, string>> = {
  theme: "JIG’s theme",
  background: "Add Background Music",
  feedback: "Feedback Effects",
};

export interface JigSettingsButtonProps {
  /** Default "background". */
  readonly kind?: JigSettingsButtonKind | undefined;
  readonly host?: HostProps | undefined;
  readonly testId?: string | undefined;
}

export function JigSettingsButton(props: JigSettingsButtonProps): JSX.Element {
  const kind = () => props.kind ?? "background";
  const root = hostAttrs("JigSettingsButton", undefined, () => props.host);
  return (
    <span {...root} data-kind={kind()}>
      <button form="" class={styles["button"]} data-testid={props.testId}>
        <div class={styles["label"]}>
          <ImgUi path={`entry/jig/settings/${kind()}.svg`} host={{ class: [styles["img"], styles["inactive"]] }} />
          <ImgUi path={`entry/jig/settings/${kind()}-active.svg`} host={{ class: [styles["img"], styles["active"]] }} />
          <span>{STR_LABEL[kind()]}</span>
        </div>
        <FaIcon icon="fa-light fa-chevron-right" />
      </button>
    </span>
  );
}

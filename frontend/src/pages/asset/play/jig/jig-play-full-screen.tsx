// The full screen button (elements/src/entry/asset/play/jig/full-screen.ts). Consumers: full-screen-button.
import type { JSX } from "@solidjs/web";
import { FaButton } from "../../../../ui/fa-button/fa-button";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import actionStyles from "./action-styles.module.css";

export interface JigPlayFullScreenProps {
  /** Default false. */
  isFullScreen?: boolean | undefined;
  /** data-testid of the <button>. */
  testId?: string | undefined;
  host?: HostProps | undefined;
}

export function JigPlayFullScreen(props: JigPlayFullScreenProps): JSX.Element {
  const root = hostAttrs("JigPlayFullScreen", undefined, () => props.host);
  return (
    <span {...root}>
      <FaButton
        icon={`fa-regular fa-arrows-${props.isFullScreen === true ? "min" : "max"}imize`}
        testId={props.testId}
        host={{ class: [actionStyles["action"], actionStyles["middle"]] }}
      />
    </span>
  );
}

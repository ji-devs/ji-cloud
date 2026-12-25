// The white banner with one line of text at the top of the stage: "Trace the letter A".
//
// Owns: tracing-banner of elements/src/module/tracing/play/misc.ts. Consumers: play/base/game, edit/base/main.
// Cases: play/base/base.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import styles from "./tracing-banner.module.css";

export interface TracingBannerProps {
  readonly children?: JSX.Element;
  readonly host?: HostProps | undefined;
}

export function TracingBanner(props: TracingBannerProps): JSX.Element {
  const root = hostAttrs("TracingBanner", styles["host"], () => props.host);
  return (
    <span {...root}>
      <span dir="auto">{props.children}</span>
    </span>
  );
}

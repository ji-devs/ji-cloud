// The box of the home page (elements/src/entry/home/home/home-full.ts). Consumers: home. Cases: home.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../ui/host";
import styles from "./home-full.module.css";

export interface HomeFullProps {
  children?: JSX.Element;
  host?: HostProps | undefined;
}

export function HomeFull(props: HomeFullProps): JSX.Element {
  const root = hostAttrs("HomeFull", styles["host"], () => props.host);
  return (
    <span {...root}>
      <main>{props.children}</main>
    </span>
  );
}

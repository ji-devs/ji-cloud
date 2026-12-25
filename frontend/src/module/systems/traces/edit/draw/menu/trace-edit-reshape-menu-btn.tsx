// One button of the reshape bar: a shape, or the confirm button at its end
// (elements/src/module/_common/edit/widgets/trace/edit-reshape-menu-btn.ts).
// It is not a <button>; the caller listens for the click on the host.
// Consumers: edit/draw/menu/menu.tsx. Cases: edit.test.tsx.
import type { JSX } from "@solidjs/web";
import { Match, Switch } from "solid-js";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import { ImgUi } from "../../../../../../ui/img-ui/img-ui";
import { FREE_PATH } from "./free-path";
import styles from "./trace-edit-reshape-menu-btn.module.css";

export type ReshapeKind = "free" | "rect" | "ellipse" | "confirm";

const ELLIPSE_PATH =
  "M58.381,32a16.121,16.121,0,0,1-4.075-.522l.508-1.935a14.262,14.262,0,0,0,5.565.316l.282,1.98A16.455,16.455,0,0,1,58.381,32Zm5.387-.926-.673-1.884a13.932,13.932,0,0,0,4.769-2.875l1.354,1.473A15.91,15.91,0,0,1,63.768,31.074Zm-12.46-.713a15.986,15.986,0,0,1-5.04-3.883l1.514-1.31a13.99,13.99,0,0,0,4.411,3.4Zm20.041-4.955-1.62-1.178a13.829,13.829,0,0,0,2.316-5.056L74,19.623A15.822,15.822,0,0,1,71.349,25.406ZM44.423,23.869a15.783,15.783,0,0,1-1.967-6.046l1.991-.226a13.831,13.831,0,0,0,1.719,5.287ZM74.4,16.456l-2-.055c0-.133.006-.267.006-.4a13.914,13.914,0,0,0-.952-5.081l1.867-.725A15.9,15.9,0,0,1,74.41,16C74.41,16.152,74.408,16.3,74.4,16.456Zm-30-1.656-2-.169a15.822,15.822,0,0,1,1.792-6.1l1.771.936A13.827,13.827,0,0,0,44.407,14.8ZM70.181,8.431A14.006,14.006,0,0,0,66.3,4.441l1.132-1.65a16.008,16.008,0,0,1,4.437,4.557ZM47.523,7.138l-1.55-1.267A15.992,15.992,0,0,1,50.9,1.847l.937,1.767A14.029,14.029,0,0,0,47.523,7.138ZM63.841,3.1A13.955,13.955,0,0,0,58.381,2h-.005a14.037,14.037,0,0,0-3.948.563L53.865.644A16.059,16.059,0,0,1,58.376,0h.005a15.948,15.948,0,0,1,6.24,1.258Z";
const RECT_PATH =
  "M28,32H22V30h6Zm-9,0H13V30h6Zm-9,0H4V30h6Zm22-1H30V25h2ZM2,31H0V25H2Zm30-9H30V16h2ZM2,22H0V16H2Zm30-9H30V7h2ZM2,13H0V7H2ZM32,4H30V2H28V0h4ZM2,4H0V0H7V2H2ZM25,2H19V0h6ZM16,2H10V0h6Z";

export interface TraceEditReshapeMenuBtnProps {
  /** Default "free". */
  kind?: ReshapeKind | undefined;
  /** The confirm button is alone in the bar. */
  bothSidesRounded?: boolean | undefined;
  host?: HostProps | undefined;
}

export function TraceEditReshapeMenuBtn(props: TraceEditReshapeMenuBtnProps): JSX.Element {
  const root = hostAttrs("TraceEditReshapeMenuBtn", styles["host"], () => props.host);
  const kind = (): ReshapeKind => props.kind ?? "free";
  return (
    <span {...root} data-kind={kind()} data-bothsidesrounded={props.bothSidesRounded === true ? "" : undefined}>
      <Switch>
        <Match when={kind() === "confirm"}>
          <div class={styles["confirmBtn"]}>
            <ImgUi path="module/_common/edit/widgets/main/trace/confirm-check.svg" />
          </div>
        </Match>
        <Match when={kind() === "free"}>
          <svg xmlns="http://www.w3.org/2000/svg" class={styles["svg"]} width="32" height="32.002" viewBox="0 0 32 32.002">
            <path d={FREE_PATH} transform="translate(42.348)" />
          </svg>
        </Match>
        <Match when={kind() === "ellipse"}>
          <svg xmlns="http://www.w3.org/2000/svg" class={styles["svg"]} width="32" height="32" viewBox="0 0 32 32">
            <g transform="translate(0)">
              <path d={ELLIPSE_PATH} transform="translate(-42.41)" />
            </g>
          </svg>
        </Match>
        <Match when={kind() === "rect"}>
          <svg xmlns="http://www.w3.org/2000/svg" class={styles["svg"]} width="32" height="32" viewBox="0 0 32 32">
            <path d={RECT_PATH} />
          </svg>
        </Match>
      </Switch>
    </span>
  );
}

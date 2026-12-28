// One module (or course unit) in the sidebar of the asset editor and of the JIG player: its number, name and icon, its
// window with the thumbnail over a part of the Jiggling, and the editor's controls.
//
// Owns: elements/src/entry/asset/_common/sidebar-modules/module.ts. Consumers: pages/asset/play/jig/sidebar,
// pages/asset/edit/edit/sidebar/spot. Cases: sidebar-module.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { hostAttrs, type HostProps } from "../host";
import { ImgUi } from "../img-ui/img-ui";
import { moduleIconFallback, STR_MODULE_DISPLAY_NAME } from "../module-kind/module-kind";
import styles from "./sidebar-module.module.css";

export interface SidebarModuleProps {
  /** Default false. */
  selected?: boolean | undefined;
  /** The index in the asset's list; shown one higher. Default 0. */
  index?: number | undefined;
  /** Default false: the Jiggling's feet instead of a part of its body. */
  isLastModule?: boolean | undefined;
  /** The id string of the module's kind; "" (default) for none. */
  module?: string | undefined;
  /** Shown instead of the kind's name: that of a course's unit, or the game of a wheel. */
  name?: string | undefined;
  dragging?: boolean | undefined;
  collapsed?: boolean | undefined;
  /** "course" and "playlist": no Jiggling. */
  assetType?: "jig" | "resource" | "playlist" | "course" | "" | undefined;
  /** data-slot "window". */
  window?: JSX.Element;
  /** data-slot "reorder". */
  reorder?: JSX.Element;
  menu?: JSX.Element;
  add?: JSX.Element;
  host?: HostProps | undefined;
}

const DISPLAY_NAMES: ReadonlyMap<string, string> = new Map(Object.entries(STR_MODULE_DISPLAY_NAME));

type Part = readonly [file: string, styleName: string];

/** The part of the Jiggling behind a window: head, one of three pieces of its body, or feet. */
export function jigglingParts(index: number, isLastModule: boolean): readonly Part[] {
  if (index === 0) {
    return [
      ["arm-left.svg", "armLeft"],
      ["arm-right.svg", "armRight"],
      ["neck-spring.svg", "neck"],
      ["yellow/face.png", "head"],
      ["torso-columns.svg", "torsoColumns"],
    ];
  }
  if (isLastModule) {
    return [
      ["feet-spring.svg", "feetSpring"],
      ["yellow/feet-rollers.svg", "feetRollers"],
    ];
  }
  if (index % 3 === 0) return [["torso-columns.svg", "torsoColumns"]];
  return index % 3 === 1 ? [["torso-spring.svg", "torsoSpring"]] : [["torso-gears.svg", "torsoGears"]];
}

export function SidebarModule(props: SidebarModuleProps): JSX.Element {
  const root = hostAttrs("SidebarModule", styles["host"], () => props.host);
  const index = (): number => props.index ?? 0;
  const module = (): string => props.module ?? "";
  const dragging = (): boolean => props.dragging === true;
  const iconPath = (): string => `entry/jig/modules/small/${module() === "" ? "empty" : module()}.svg`;
  // A Legacy module has no name: its line is there, but empty.
  const hasSubtitle = (): boolean => (props.name ?? "") !== "" || module() !== "";
  const subtitle = (): string | undefined => (props.name ?? "") !== "" ? props.name : DISPLAY_NAMES.get(module());
  return (
    <span {...root} data-selected={props.selected === true ? "" : undefined} data-collapsed={props.collapsed === true ? "" : undefined}>
      <section class={[styles["section"], { [styles["dragging"] ?? ""]: dragging() }]}>
        <div class={styles["gridContainer"]}>
          <div class={styles["left"]}>
            <div class={styles["titleContainer"]}>
              <div class={styles["title"]}>{String(index() + 1).padStart(2, "0")}</div>
              <Show when={hasSubtitle()}>
                <div class={styles["subtitle"]}>{subtitle()}</div>
              </Show>
              <Show when={props.collapsed === true || module() !== ""}>
                <div class={styles["icon"]}>
                  <ImgUi path={iconPath()} fallbackPath={moduleIconFallback(iconPath())} host={{ class: styles["iconImage"] }} />
                </div>
              </Show>
            </div>
          </div>
          <div class={styles["openOnly"]}>
            <div class={styles["decorations"]}>
              <Show when={props.assetType !== "course" && props.assetType !== "playlist"}>
                {jigglingParts(index(), props.isLastModule === true).map(([file, styleName]) => (
                  <ImgUi path={`entry/jig/jiggling/${file}`} host={{ class: styles[styleName] }} />
                ))}
              </Show>
            </div>
            <div class={styles["window"]}>{props.window}</div>
          </div>
          <div class={[styles["right"], styles["openOnly"]]}>
            <div class={styles["reorder"]}>{props.reorder}</div>
            <div class={styles["menu"]}>{props.menu}</div>
          </div>
          <Show when={dragging()}>
            <div class={styles["dragOverlay"]} />
          </Show>
        </div>
      </section>
      <div class={[styles["addContainer"], styles["openOnly"], { [styles["dragging"] ?? ""]: dragging() }]}>
        <div class={styles["add"]}>{props.add}</div>
      </div>
    </span>
  );
}

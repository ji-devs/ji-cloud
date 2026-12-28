// Icon and label of a sidebar tab (elements/src/core/menu/menu-tabs/menu-tab-title.ts). Consumer: MenuTabWithTitle.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { elementProperty } from "../element-property";
import { hostAttrs, type HostProps } from "../host";
import { ImgUi } from "../img-ui/img-ui";
import styles from "./menu-tab-title.module.css";

const STR_LABEL_LOOKUP = {
  "": "",
  answer: "Answer",
  audio: "Audio",
  "background-image": "Background",
  "fill-color": "Fill Color",
  feedback: "Feedback",
  image: "Image",
  instructions: "Instructions",
  label: "Label",
  overlay: "Overlay",
  "play-settings": "Play Settings",
  question: "Question",
  select: "Select",
  text: "Text",
  theme: "Theme",
  tooltip: "Tooltip",
  video: "Video",
  embed: "Embed",
  trace: "Trace",
  place: "Place",
  correct: "Correct",
  incorrect: "Incorrect",
  specific: "Specific",
} as const;

export type TabKind = keyof typeof STR_LABEL_LOOKUP;

const WITHOUT_ICON: ReadonlySet<TabKind> = new Set<TabKind>(["", "correct", "incorrect", "specific"]);

export interface MenuTabTitleProps {
  kind?: TabKind | undefined;
  active?: boolean | undefined;
  hover?: boolean | undefined;
  disabled?: boolean | undefined;
  /** Icon only. */
  small?: boolean | undefined;
  host?: HostProps | undefined;
}

export function MenuTabTitle(props: MenuTabTitleProps): JSX.Element {
  const root = hostAttrs("MenuTabTitle", styles["host"], () => props.host);
  const hover = elementProperty(() => props.hover ?? false);
  const watchHover = (element: HTMLElement): void => {
    element.addEventListener("mouseenter", () => hover.setNeq(true));
    element.addEventListener("mouseleave", () => hover.setNeq(false));
  };
  const kind = (): TabKind => props.kind ?? "";
  const highlight = (): boolean => props.active === true || hover.signal();
  const icon = (suffix: string): string => `module/_common/edit/widgets/sidebar/menu-tabs/${kind()}${suffix}.svg`;
  return (
    // aria-label: browsers name an unknown element by its title, but not a span.
    <span
      {...root}
      ref={watchHover}
      title={STR_LABEL_LOOKUP[kind()]}
      aria-label={STR_LABEL_LOOKUP[kind()]}
      data-testid="moduleEditor.tabTitle"
      data-active={props.active ?? false}
      data-disabled={props.disabled ?? false}
    >
      <Show when={!WITHOUT_ICON.has(kind())}>
        <ImgUi path={icon("")} host={{ class: [styles["icon"], { [styles["hidden"] ?? ""]: highlight(), [styles["disabledIcon"] ?? ""]: props.disabled === true }] }} />
        <ImgUi path={icon("-active")} host={{ class: [styles["icon"], { [styles["hidden"] ?? ""]: !highlight() }] }} />
      </Show>
      <Show when={props.small !== true}>
        <div class={{ [styles["highlight"] ?? ""]: highlight() && props.disabled !== true, [styles["disabled"] ?? ""]: props.disabled === true }}>
          {STR_LABEL_LOOKUP[kind()]}
        </div>
      </Show>
    </span>
  );
}

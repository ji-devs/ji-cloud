// One line of the menu of a picture or an embed: it closes the menu, then acts on the sticker's place in the list.
// Consumers: sprite/menu/menu.tsx, embed/menu/menu.tsx. Cases: sprite.test.tsx, embed.test.tsx.
import type { JSX } from "@solidjs/web";
import { onCapture } from "../../../lib/listen";
import { MenuLine, type MenuLineIcon } from "../../../ui/menu-line/menu-line";
import { closeMenu } from "../transform/actions";
import type { TransformState } from "../transform/state";

export interface StickerMenuLineProps {
  icon: MenuLineIcon;
  /** Replaces the icon's label. */
  label?: string | undefined;
  /** Whose menu it is; undefined for a line that opens another page of the menu. */
  transform?: TransformState | undefined;
  isShown?: boolean | undefined;
  onChoose: () => void;
}

export function StickerMenuLine(props: StickerMenuLineProps): JSX.Element {
  const choose = (): void => {
    if (props.transform !== undefined) closeMenu(props.transform);
    props.onChoose();
  };
  return (
    <MenuLine
      icon={props.icon}
      customLabel={props.label}
      host={{
        "data-testid": "board.menuLine",
        "data-icon": props.icon,
        style: props.isShown === false ? { display: "none" } : undefined,
        ref: onCapture("click", choose),
      }}
    />
  );
}

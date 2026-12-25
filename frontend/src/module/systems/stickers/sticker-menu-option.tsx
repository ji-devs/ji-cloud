// A line with a check box on the animation pages of a sticker's menu.
//
// Consumers: ./text/menu/menu.tsx, ./sprite/menu/menu.tsx. Cases: text/text.test.tsx.
import type { JSX } from "@solidjs/web";
import { onCapture } from "../../../lib/listen";

export function StickerMenuOption(props: { label: string; checked: boolean; onChoose: () => void }): JSX.Element {
  return (
    <span data-testid="board.menuOption" style={{ "white-space": "nowrap" }} ref={onCapture("click", () => props.onChoose())}>
      <input
        type="checkbox"
        checked={props.checked}
        // The browser ticks and unticks by itself. The box shows what is chosen, which the click may not have changed.
        onChange={({ currentTarget }) => queueMicrotask(() => { currentTarget.checked = props.checked; })}
      />
      {props.label}
    </span>
  );
}

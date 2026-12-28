// The three tools. The chosen one is in the student's hand.
//
// Consumers: ./view.tsx. Cases: ../player.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, untrack } from "solid-js";
import { onCapture } from "../../../../../lib/listen";
import { pictureUrl, TOOLS, type Tool } from "../../common/models";
import { setTool, type Game } from "../game/state";
import styles from "./view.module.css";

const STR_TOOLS = "Tools";
const STR_TOOL: Readonly<Record<Tool, string>> = { pick: "Pick", shovel: "Shovel", brush: "Brush" };

export function ToolBelt(props: { readonly game: Game }): JSX.Element {
  const game = untrack(() => props.game);
  const choose = (tool: Tool): void => {
    setTool(game, tool);
    game.sounds.soft();
  };
  return (
    <div class={styles["tools"]} role="group" aria-label={STR_TOOLS}>
      <For each={TOOLS}>
        {(tool) => (
          <button type="button" class={styles["tool"]} aria-pressed={game.tool.signal() === tool ? "true" : "false"} data-testid={`digSite.${tool}`} ref={onCapture("click", () => choose(tool))}>
            <img src={pictureUrl(tool)} alt="" draggable={false} />
            {STR_TOOL[tool]}
          </button>
        )}
      </For>
    </div>
  );
}

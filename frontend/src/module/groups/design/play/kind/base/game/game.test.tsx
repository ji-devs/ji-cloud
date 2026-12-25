import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, expect, it, vi } from "vitest";
import { createMutable } from "../../../../../../../lib/mutable";
import { Game } from "./game";
import { finish } from "./hints/actions";
import { createHints, type HintsState, type Phase } from "./hints/state";

let dispose: (() => void) | undefined;
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
});

function mount(first: Phase) {
  const game = { phase: createMutable<Phase>(first), name: "board" };
  const hints: HintsState<typeof game>[] = [];
  const playing = vi.fn();
  dispose = render(
    () => (
      <Game
        state={game}
        Hints={(props) => {
          hints.push(props.state);
          return <p>hints {props.state.game.name}</p>;
        }}
        Playing={(props) => {
          playing();
          return <p>playing {props.game.name}</p>;
        }}
      />
    ),
    document.body,
  );
  flush();
  return { game, hints, playing };
}

it("shows the hints, then the play when they are finished, and starts the play once", () => {
  const { hints, playing } = mount("ShowHints");
  expect(document.body.textContent).toBe("hints board");
  expect(playing).not.toHaveBeenCalled();
  const [state] = hints;
  if (state === undefined) throw new Error("no hints");
  finish(state);
  flush();
  expect(document.body.textContent).toBe("playing board");
  // A second end of the hints must not start the play again: it would lose what was dragged.
  finish(state);
  flush();
  expect(playing).toHaveBeenCalledTimes(1);
});

it("starts with the play when the game has no hints", () => {
  const { hints } = mount("Playing");
  expect(document.body.textContent).toBe("playing board");
  expect(hints).toEqual([]);
});

it("ends the hints of the game they belong to", () => {
  const game = { phase: createMutable<Phase>("ShowHints") };
  finish(createHints(game));
  expect(game.phase.get()).toBe("Playing");
});

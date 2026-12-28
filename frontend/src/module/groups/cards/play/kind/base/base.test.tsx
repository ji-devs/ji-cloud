import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, expect, test } from "vitest";
import { createMutable } from "../../../../../../lib/mutable";
import { CardsGameView, type Phase } from "./base";

let dispose: (() => void) | undefined;
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.replaceChildren();
});

test("the game is on the page only while it is played, over a background that stays", () => {
  const phase = createMutable<Phase<string>>({ kind: "Init" });
  const base = { background: null, themeId: "Chalkboard" as const, phase };
  const container = document.body.appendChild(document.createElement("div"));
  dispose = render(() => <CardsGameView base={base} GameView={(props) => <b>{props.game}</b>} />, container);
  const main = container.querySelector('[data-slot="main"]');
  const background = main?.firstElementChild;
  expect(background).not.toBeNull();
  expect(container.querySelector("b")).toBeNull();
  phase.set({ kind: "Playing", game: "round" });
  flush();
  expect(container.querySelector("b")?.textContent).toBe("round");
  phase.set({ kind: "Ending" });
  flush();
  expect(container.querySelector("b")).toBeNull();
  expect(main?.firstElementChild).toBe(background);
});

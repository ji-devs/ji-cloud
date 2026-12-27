// The screen of Make the verb.
//
// Consumers: ../game/game.tsx. Cases: make-the-verb.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import { SHORESH_WHEEL_MODES } from "../../../../lib/module-body/shoresh-wheel";
import { EndCard } from "../../../groups/wheel/stage/panel";
import { Stage } from "../../../groups/wheel/stage/stage";
import { STR_KIND } from "../common/kind";
import { canTurn } from "../common/verb-check";
import { VerbControls, VerbPanel } from "../common/verb-panel";
import { ShoreshWheel } from "../wheel/shoresh-wheel";
import { maxPoints, next, playAgain, type MakeTheVerb } from "./state";

const STR_TITLE = SHORESH_WHEEL_MODES.label("MakeTheVerb");

export function MakeTheVerbView(props: { readonly game: MakeTheVerb }): JSX.Element {
  const game = untrack(() => props.game);
  const { check, env, place, points, questions } = game;
  return (
    <Stage
      kind={STR_KIND}
      name={STR_TITLE}
      wheel={<ShoreshWheel wheel={check.wheel} isLive={() => canTurn(check)} />}
      controls={
        <Show when={place.signal() !== undefined}>
          <VerbControls check={check} />
        </Show>
      }
    >
      <Show
        when={place.signal() !== undefined}
        fallback={<EndCard score={points.signal() / maxPoints(game)} text={`You got ${points.signal()} of ${maxPoints(game)} points.`} onAgain={() => playAgain(game)} onDone={env.onDone} />}
      >
        <VerbPanel check={check} title={STR_TITLE} withMeaning place={place.signal() ?? 0} count={questions.signal().length} onNext={() => next(game)} />
      </Show>
    </Stage>
  );
}

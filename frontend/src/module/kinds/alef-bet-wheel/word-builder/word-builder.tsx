// The screen of Word builder.
//
// Consumers: ../game/game.tsx. Cases: word-builder.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import { ALEF_BET_WHEEL_MODES } from "../../../../lib/module-body/alef-bet-wheel";
import { routedOnCleanup } from "../../../../lib/routed";
import { englishOf } from "../../../groups/wheel/alef-bet/letters";
import type { BuildWord, Stage as WordStage } from "../common/word-bank";
import { WordPicture } from "../common/word-picture";
import { GameWheel, WheelControls } from "../../../groups/wheel/alef-bet/game-wheel";
import { WheelNote } from "../../../groups/wheel/stage/turn-controls";
import { Dots, EndCard, PanelButtons, PanelCard, PanelMessage } from "../../../groups/wheel/stage/panel";
import { Stage } from "../../../groups/wheel/stage/stage";
import { SpeakerIcon, StageButton } from "../../../groups/wheel/stage/stage-button";
import { BlendSlider } from "./blend-slider";
import { blend, canTurn, check, hearSlowly, hearSound, hearWord, letterOnly, maxPoints, nextWord, playAgain, soundsIn, stopReading, wordOf, type WordBuilder } from "./state";
import { STR_KIND } from "../common/kind";
import styles from "./word-builder.module.css";

const STAGE_NAMES: Readonly<Record<WordStage, string>> = {
  1: "Stage 1 · Easy 2-letter words",
  2: "Stage 2 · Harder 2-letter words",
  3: "Stage 3 · 3-letter words",
};
const STR_BUILD = "Build this word";
const STR_ONE_BY_ONE = "One sound at a time.";
const STR_BLEND = "Blend the sounds";
const STR_SLIDE = "Slide the button all the way.";
const STR_PRESS = "Listen to the sounds together.";
const STR_READ = "You read it!";
const STR_MAKE_THIS = "make this";
const STR_NO_VOWEL = "no vowel";
const STR_SILENT = "silent";
const STR_LISTEN_AGAIN = "Not yet. Listen again and try.";
const STR_LETTER = "Here is the letter. Now find the vowel.";
const STR_LETTER_ONLY = "Here is the letter. Press Check.";
const STR_SOUND = "Here is the sound. Press Check.";
const STR_ALL_THE_WAY = "Slide it all the way!";
const STR_POINT = "+1 for reading the word!";
const STR_NOTE_BLEND = "Now blend the sounds!";
const STR_HEAR = "Hear it";
const STR_CHECK = "Check";
const STR_SLOWLY = "Hear it slowly";
const STR_READ_IT = "Read it!";
const STR_HEAR_WORD = "Hear the word";
const STR_NEXT = "Next word";
const STR_FINISH = "See my score";

/** Of the tiles, in pixels of the design. */
const MAX_TILE = 104;
const ROW = 480;
const TILE_GAP = 12;

export function WordBuilderView(props: { readonly game: WordBuilder }): JSX.Element {
  const game = untrack(() => props.game);
  const { wheel, now, points, env } = game;
  routedOnCleanup(() => stopReading(game));
  const step = () => now.signal()?.step;
  return (
    <Stage
      kind={STR_KIND}
      name={ALEF_BET_WHEEL_MODES.label("WordBuilder")}
      wheel={<GameWheel wheel={wheel} letterOnly={letterOnly(game)} isLive={() => canTurn(game)} onHub={() => hearSound(game)} />}
      controls={
        <Show when={step() === "Build"} fallback={<Show when={step()}>{(open) => <WheelNote>{open() === "Blend" ? STR_NOTE_BLEND : STR_READ}</WheelNote>}</Show>}>
          <WheelControls wheel={wheel} isLive={() => canTurn(game)} />
        </Show>
      }
    >
      <Show
        when={wordOf(game)}
        fallback={<EndCard score={points.signal() / maxPoints(game)} text={`You got ${points.signal()} of ${maxPoints(game)} points.`} onAgain={() => playAgain(game)} onDone={env.onDone} />}
      >
        {(word) => (
          <>
            <Heading game={game} word={word()} />
            <PanelCard tone={step() === "Read" ? "right" : "plain"}>
              <WordHead game={game} word={word()} />
              <Tiles game={game} word={word()} />
            </PanelCard>
            <Middle game={game} word={word()} />
            <Buttons game={game} word={word()} />
          </>
        )}
      </Show>
    </Stage>
  );
}

interface PartProps {
  /** Read once. */
  readonly game: WordBuilder;
  readonly word: BuildWord;
}

function Heading(props: PartProps): JSX.Element {
  const { words, now } = untrack(() => props.game);
  const place = (): number => now.signal()?.word ?? 0;
  const inStage = (): readonly BuildWord[] => words.signal().filter(({ stage }) => stage === props.word.stage);
  const done = (): number => inStage().indexOf(props.word) + (now.signal()?.step === "Read" ? 1 : 0);
  return (
    <div class={styles["heading"]}>
      <Show when={props.word.stage} fallback={<span>{`Word ${place() + 1} of ${words.signal().length}`}</span>}>
        {(stage) => (
          <>
            <span>{STAGE_NAMES[stage()]}</span>
            <Dots count={inStage().length} done={done()} />
          </>
        )}
      </Show>
    </div>
  );
}

/** The picture is the reward for reading the word. */
function WordHead(props: PartProps): JSX.Element {
  const { now, wheel, hasSlider } = untrack(() => props.game);
  const step = () => now.signal()?.step;
  const english = (): string => soundsIn(props.word).map(englishOf).join("");
  return (
    <div class={styles["head"]}>
      <Show when={step() === "Read"} fallback={<span class={styles["hidden"]} aria-hidden="true">?</span>}>
        <Show when={props.word.picture}>{(picture) => (
            <span class={styles["picture"]}>
              <WordPicture picture={picture()} />
            </span>
          )}</Show>
        <div class={styles["words"]}>
          <h2 class={[styles["title"], styles["read"]]}>{STR_READ}</h2>
          <span class={styles["word"]} lang="he" dir="rtl">
            {props.word.text}
          </span>
          <span class={styles["meaning"]}>{[wheel.showEnglish ? english() : "", props.word.meaning].filter((text) => text !== "").join(" · ")}</span>
        </div>
      </Show>
      <Show when={step() !== "Read"}>
        <div class={styles["words"]}>
          <h2 class={styles["title"]}>{step() === "Blend" ? STR_BLEND : STR_BUILD}</h2>
          <span class={styles["hint"]}>{step() === "Blend" ? (hasSlider ? STR_SLIDE : STR_PRESS) : STR_ONE_BY_ONE}</span>
        </div>
      </Show>
    </div>
  );
}

function Tiles(props: PartProps): JSX.Element {
  const { now, wheel } = untrack(() => props.game);
  const size = (): number => Math.min(MAX_TILE, (ROW - TILE_GAP * (props.word.parts.length - 1)) / props.word.parts.length);
  const state = (place: number): "done" | "now" | "next" => {
    const { part = 0, step } = now.signal() ?? {};
    if (step !== "Build" || place < part) return "done";
    return place === part ? "now" : "next";
  };
  const label = (place: number): string => {
    const sound = props.word.parts[place]?.sound ?? null;
    if (sound === null) return STR_SILENT;
    if (state(place) === "done") return wheel.showEnglish ? `${englishOf(sound)} ✓` : "✓";
    if (state(place) === "next") return "";
    return sound.vowel === null ? STR_NO_VOWEL : STR_MAKE_THIS;
  };
  return (
    <div class={styles["tiles"]} dir="rtl" style={{ "--tile": `calc(${size()} * var(--u))` }}>
      <For each={props.word.parts}>
        {(part, place) => (
          <div class={styles["part"]}>
            <span class={styles["tile"]} data-state={part.sound === null ? "silent" : state(place())} lang="he">
              {part.text}
            </span>
            <span class={styles["label"]} data-state={state(place())} dir="ltr">
              {label(place())}
            </span>
          </div>
        )}
      </For>
    </div>
  );
}

function Middle(props: PartProps): JSX.Element {
  const game = untrack(() => props.game);
  const { now, wheel, hasSlider, isLetGo } = game;
  const missText = (): string => {
    const misses = now.signal()?.misses ?? 0;
    if (misses < 2) return STR_LISTEN_AGAIN;
    if (misses > 2) return STR_SOUND;
    return letterOnly(game) ? STR_LETTER_ONLY : STR_LETTER;
  };
  return (
    <>
      <Show when={now.signal()?.step === "Build" && (now.signal()?.misses ?? 0) > 0}>
        <PanelMessage tone="wrong">{missText()}</PanelMessage>
      </Show>
      <Show when={now.signal()?.step === "Blend"}>
        <div class={styles["blend"]}>
          <Show when={wheel.showEnglish}>
            <div class={styles["sum"]}>
              <For each={soundsIn(props.word)}>
                {(sound, place) => (
                  <>
                    <Show when={place() > 0}>
                      <span>+</span>
                    </Show>
                    <span class={styles["sound"]}>{englishOf(sound)}</span>
                  </>
                )}
              </For>
            </div>
          </Show>
          <Show when={hasSlider}>
            <BlendSlider game={game} />
          </Show>
          <Show when={isLetGo.signal()}>
            <span class={styles["again"]} role="status">
              {STR_ALL_THE_WAY}
            </span>
          </Show>
        </div>
      </Show>
      <Show when={now.signal()?.step === "Read"}>
        <PanelMessage tone="right">{STR_POINT}</PanelMessage>
      </Show>
    </>
  );
}

function Buttons(props: PartProps): JSX.Element {
  const game = untrack(() => props.game);
  const { now, words, hasSlider } = game;
  const isLast = (): boolean => (now.signal()?.word ?? 0) + 1 >= words.signal().length;
  return (
    <PanelButtons>
      <Show when={now.signal()?.step === "Build"}>
        <StageButton color="white" onClick={() => hearSound(game)}>
          <SpeakerIcon />
          {STR_HEAR}
        </StageButton>
        <StageButton color="blue" large onClick={() => check(game)}>
          {STR_CHECK}
        </StageButton>
      </Show>
      <Show when={now.signal()?.step === "Blend"}>
        <StageButton color="white" onClick={() => hearSlowly(game)}>
          <SpeakerIcon />
          {STR_SLOWLY}
        </StageButton>
        <Show when={!hasSlider}>
          <StageButton color="blue" large onClick={() => blend(game)}>
            {STR_READ_IT}
          </StageButton>
        </Show>
      </Show>
      <Show when={now.signal()?.step === "Read"}>
        <Show when={props.word.audio !== null}>
          <StageButton color="white" onClick={() => hearWord(game)}>
            <SpeakerIcon />
            {STR_HEAR_WORD}
          </StageButton>
        </Show>
        <StageButton color="green" large onClick={() => nextWord(game)}>
          {isLast() ? STR_FINISH : STR_NEXT}
        </StageButton>
      </Show>
    </PanelButtons>
  );
}

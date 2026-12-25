// A card of the card games: two faces that turn over, in the theme's colours.
//
// Owns: components/src/module/_groups/cards/play/card/dom/dom.rs (CardOptions, render_card, render_card_mixin) and
// the play-card element (elements/src/module/_groups/cards/play/card/card.ts). What a caller's mixin set is a prop
// here (`flipped`, `effect`, `hasTransform`) or goes through `host` (styles, listeners, ref).
// Consumers: the players and the settings previews of the four card kinds.
// Cases: card.test.tsx.
import type { JSX } from "@solidjs/web";
import { createSignal, Show } from "solid-js";
import { audioMixer, audioPathLib } from "../../../../../lib/audio";
import type { CardsCard, CardsMode, ThemeId } from "../../../../../contract/index";
import { CARDS_MODES } from "../../../../../lib/module-body/cards";
import { onCapture } from "../../../../../lib/listen";
import { routedEffect } from "../../../../../lib/routed";
import { themeIdStr } from "../../../../../lib/themes";
import { hostAttrs, type HostProps } from "../../../../../ui/host";
import { ImgUi } from "../../../../../ui/img-ui/img-ui";
import type { AudioSlot } from "../../../../shell/play/audio-slot";
import { cardBackFullPath, getContentStyle, type Effect, type StyleKind } from "../../helpers";
import { negateSide, type Side, type Size } from "../../lookup";
import { CardMedia, SIZE_ID, type SimpleTransform } from "./common";
import styles from "./styles.module.css";

export interface PlayCardProps {
  readonly card: CardsCard;
  /** Shown on the other side, in the opposite side's style. The theme's card back when absent. */
  readonly backCard?: CardsCard | undefined;
  readonly themeId: ThemeId;
  readonly mode: CardsMode;
  readonly side: Side;
  readonly size: Size;
  /** Face up. Default false. */
  readonly flipped?: boolean;
  /** Turns over while the pointer is on it. Default false. */
  readonly flipOnHover?: boolean;
  /** A click plays the card's audio and keeps its handle here; a card without audio stops what the slot holds. */
  readonly playAudioOnClick?: AudioSlot;
  /** Keeps its place but is not visible. Default false. */
  readonly transparent?: boolean;
  /** Takes no place. Default false. */
  readonly hidden?: boolean;
  /** Only its presence matters: the values are not applied (elements card.ts:177). */
  readonly simpleTransform?: SimpleTransform | undefined;
  /** Positioned absolutely, for a caller that moves the card with a transform. Default false. */
  readonly hasTransform?: boolean;
  /** Default "theme". */
  readonly styleKind?: StyleKind;
  readonly effect?: Effect;
  /** The longest text of all the cards, for one text size on all of them. */
  readonly cardTextLen?: number | undefined;
  /** The caller's style wins over visibility and display set by `transparent` and `hidden`. */
  readonly host?: HostProps;
}

type Listener<E> = ((event: E) => void) | { readonly 0: (data: unknown, event: E) => void; readonly 1: unknown };

/** Calls a listener of the caller's `host`, in either form Solid takes. */
function callListener<E>(listener: Listener<E> | undefined, event: E): void {
  if (typeof listener === "function") listener(event);
  else if (listener !== undefined) listener[0](listener[1], event);
}

export function PlayCard(props: PlayCardProps): JSX.Element {
  // The element's own `flipped` property: hovering toggles it, and the caller's next value replaces it.
  const [hoverFlipped, setHoverFlipped] = createSignal<boolean | undefined>(undefined);
  const flipped = (): boolean => hoverFlipped() ?? props.flipped === true;
  routedEffect(
    () => props.flipped,
    () => {
      setHoverFlipped(undefined);
    },
    { defer: true },
  );
  const toggleOnHover = (): void => {
    if (props.flipOnHover === true) setHoverFlipped(!flipped());
  };

  const theme = (): string => themeIdStr(props.themeId);
  const mode = (): string => CARDS_MODES.asStrId(props.mode);
  const styleKind = (): StyleKind => props.styleKind ?? "theme";
  const style = (): JSX.CSSProperties => {
    const own: JSX.CSSProperties = {
      visibility: props.transparent === true ? "hidden" : "visible",
      display: props.hidden === true ? "none" : "block",
    };
    const caller = props.host?.style;
    return typeof caller === "object" && caller !== null ? { ...own, ...caller } : own;
  };

  const audioSlot = props.playAudioOnClick;
  const playAudio = (): void => {
    const audio = props.card.audio;
    // Legacy behavior: components/src/module/_groups/cards/play/card/dom/dom.rs:153-155 (PB-Q-card-quiz-31): a card
    // without audio stops whatever is playing.
    audioSlot?.set(audio === null ? undefined : audioMixer.play(audioPathLib(audio), false));
  };

  const root = hostAttrs("PlayCard", styles["host"], () => props.host);
  const { onMouseEnter, onMouseLeave } = root;
  // The caller's click listener is on the same element, before the audio's (dom.rs:138-157).
  const listenForAudio = audioSlot === undefined ? undefined : onCapture("click", playAudio);
  return (
    <span
      {...root}
      ref={listenForAudio}
      style={style()}
      data-size={SIZE_ID[props.size]}
      data-side={props.side}
      data-flipped={flipped() ? "" : undefined}
      data-has-transform={props.hasTransform === true || props.simpleTransform !== undefined ? "" : undefined}
      data-effect={props.effect ?? undefined}
      onMouseEnter={(event) => {
        // The element's own hover listener comes before the caller's (card.ts:148-149). Both bubble: dominator
        // gives mouseenter and mouseleave the bubble phase (dominator 0.5.31 src/events.rs:281-305).
        toggleOnHover();
        callListener(onMouseEnter, event);
      }}
      onMouseLeave={(event) => {
        toggleOnHover();
        callListener(onMouseLeave, event);
      }}
    >
      <section class={[styles["section"], styles["flipper"]]}>
        <div class={[styles["front"], styles["content"], styles["slotParent"]]} style={getContentStyle(styleKind(), theme(), mode(), props.side)}>
          <CardMedia card={props.card} size={props.size} cardTextLen={props.cardTextLen} />
        </div>
        <div class={styles["back"]}>
          <Show when={props.backCard} fallback={<ImgUi host={{ class: styles["backImage"] }} path={cardBackFullPath(theme())} />}>
            {(back) => (
              <div class={[styles["content"], styles["slotParent"]]} style={getContentStyle(styleKind(), theme(), mode(), negateSide(props.side))}>
                <CardMedia card={back()} size={props.size} cardTextLen={props.cardTextLen} slot="backSideContent" />
              </div>
            )}
          </Show>
        </div>
      </section>
    </span>
  );
}

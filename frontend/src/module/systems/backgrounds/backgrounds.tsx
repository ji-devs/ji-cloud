// The picture behind a module: the colour or image the teacher chose, or else the theme's background.
//
// Owns: components/src/backgrounds/dom.rs. SingleBackground has one override (the card kinds); Backgrounds and
// BackgroundsRaw have two layers (the design kinds, while edited and as saved).
// Consumers: groups/cards/edit/main, groups/design, module/kinds/<kind>/play/base.
// Cases: backgrounds.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { Background, Backgrounds as SavedBackgrounds, Image, ThemeId } from "../../../contract/index";
import { rgba8ToHex } from "../../../lib/colors";
import { THEME_ID_STR } from "../../../lib/themes";
import { hostAttrs, type HostProps } from "../../../ui/host";
import { ImgJi } from "../../../ui/img-ji/img-ji";
import { ImgUi } from "../../../ui/img-ui/img-ui";
import styles from "./backgrounds.module.css";
import { imageProps } from "./image-props";
import type { Backgrounds as BackgroundsState } from "./state";

export interface SingleBackgroundProps {
  /** The override; null shows the theme's picture alone. */
  background: Background | null;
  themeId: ThemeId;
  /** `slot` is `host={{ "data-slot": "bg" }}`. */
  host?: HostProps;
}

export function SingleBackground(props: SingleBackgroundProps): JSX.Element {
  const root = hostAttrs("SingleBackground", styles["contents"], () => props.host);
  return (
    <span {...root}>
      <ThemeBackground themeId={props.themeId} under={props.background} />
      <Layer background={props.background} />
    </span>
  );
}

export interface BackgroundsRawProps {
  backgrounds: SavedBackgrounds;
  themeId: ThemeId;
  /** `slot` is `host={{ "data-slot": "bg" }}`. */
  host?: HostProps | undefined;
}

/** render_backgrounds_raw. */
export function BackgroundsRaw(props: BackgroundsRawProps): JSX.Element {
  const root = hostAttrs("Backgrounds", styles["contents"], () => props.host);
  return (
    <span {...root} data-testid="board.background">
      <ThemeBackground themeId={props.themeId} under={props.backgrounds.layer_1} />
      <Layer background={props.backgrounds.layer_1} />
      <Layer background={props.backgrounds.layer_2} />
    </span>
  );
}

export interface BackgroundsProps {
  state: BackgroundsState;
  host?: HostProps | undefined;
}

/** render_backgrounds. */
export function Backgrounds(props: BackgroundsProps): JSX.Element {
  return (
    <BackgroundsRaw
      backgrounds={{ layer_1: props.state.layer1.signal(), layer_2: props.state.layer2.signal() }}
      themeId={props.state.themeId()}
      host={props.host}
    />
  );
}

/** Left out under a background of the teacher's own, so that it does not show while that one loads. */
function ThemeBackground(props: { themeId: ThemeId; under: Background | null }): JSX.Element {
  const isReplaced = (): boolean => backgroundImage(props.under) !== undefined || isOpaque(props.under);
  return (
    <Show when={!isReplaced()}>
      <ImgUi path={`theme/${THEME_ID_STR[props.themeId]}/bg.jpg`} host={{ class: styles["layer"] }} />
    </Show>
  );
}

function isOpaque(background: Background | null): boolean {
  return background !== null && "Color" in background && background.Color?.a === 255;
}

/** A colour or a picture; a removed one, and the colour "none", show nothing. */
function Layer(props: { background: Background | null }): JSX.Element {
  return (
    <>
      <Show when={backgroundColor(props.background)}>
        {(color) => <div class={styles["layer"]} style={{ "background-color": color() }} />}
      </Show>
      <Show when={backgroundImage(props.background)}>
        {/* Legacy behavior: components/src/backgrounds/dom.rs:138-142 (PB-Q-shared-board-509): the image's kind is not passed. */}
        {(image) => <ImgJi id={image().id} lib={imageProps(image()).lib} size="full" host={{ class: styles["layer"] }} />}
      </Show>
    </>
  );
}

function backgroundColor(background: Background | null): string | undefined {
  if (background === null || !("Color" in background) || background.Color === null) return undefined;
  return rgba8ToHex(background.Color);
}

function backgroundImage(background: Background | null): Image | undefined {
  return background !== null && "Image" in background ? background.Image : undefined;
}

// The page a new module starts with: a header and a carousel of the modes; a click on one makes the content.
//
// Owns: components/src/module/_common/edit/entry/choose/dom.rs and elements/src/module/_common/edit/widgets/choose-mode/choose-mode.ts.
// The arrows scroll by one carousel width; at an end the arrow is grey and still scrolls.
// Consumers: entry.tsx. Cases: choose.test.tsx.
import type { JSX } from "@solidjs/web";
import { createSignal, For, Show, untrack } from "solid-js";
import { onCapture } from "../../../../../lib/listen";
import { MODULE_KIND_STR } from "../../../../../lib/module-kind";
import { routedOnSettled } from "../../../../../lib/routed";
import { hostAttrs, type HostProps } from "../../../../../ui/host";
import { ImgUi } from "../../../../../ui/img-ui/img-ui";
import { moduleKindText, STR_MODULE_CHOOSE_HEADER } from "../../../../../ui/module-kind/module-kind";
import { ChooseModeOption } from "./choose-mode-option";
import styles from "./choose.module.css";
import type { Choose as ChooseState } from "./state";

const STR_SUBTITLE = "Best ways to use this activity:";

/** choose.module.css repeats it as --nav-button-width. */
const NAV_BUTTON_WIDTH = 80;

export interface CarouselEnds {
  readonly left: boolean;
  readonly right: boolean;
}

/** recalculatePosition: which ends of its content the carousel is at. */
export function carouselEnds(carousel: Pick<HTMLElement, "scrollWidth" | "clientWidth" | "scrollLeft">): CarouselEnds {
  const { scrollWidth, clientWidth, scrollLeft } = carousel;
  if (scrollWidth <= clientWidth) return { left: true, right: true };
  if (scrollLeft === 0) return { left: true, right: false };
  return { left: false, right: scrollWidth - scrollLeft - clientWidth - NAV_BUTTON_WIDTH < 1 };
}

export interface ChooseProps<Mode> {
  /** Read once. */
  readonly state: ChooseState<Mode>;
  readonly host?: HostProps | undefined;
}

export function Choose<Mode>(props: ChooseProps<Mode>): JSX.Element {
  const { body, ChooseModeFallback, onModeChange } = untrack(() => props.state);
  const kind = MODULE_KIND_STR[body.kind];
  let carousel!: HTMLDivElement;
  const [ends, setEnds] = createSignal<CarouselEnds>({ left: true, right: true });
  const recalculatePosition = (): void => {
    setEnds(carouselEnds(carousel));
  };
  const scrollBy = (screens: 1 | -1): void => {
    carousel.scroll({ left: carousel.scrollLeft + screens * carousel.clientWidth, behavior: "smooth" });
  };
  routedOnSettled(recalculatePosition);

  const root = hostAttrs("ChooseMode", styles["host"], () => props.host);
  return (
    <span {...root} data-slot="main" data-testid="moduleEditor.choose">
      <header class={styles["header"]}>
        <div class={styles["title"]}>{body.chooseModeHeader || moduleKindText(STR_MODULE_CHOOSE_HEADER, kind)}</div>
        <div class={styles["subtitle"]}>{body.chooseModeSubtitle || STR_SUBTITLE}</div>
      </header>
      <div class={styles["carouselWrapper"]}>
        <div class={[styles["navButton"], styles["left"]]} onClick={() => scrollBy(-1)}>
          <ImgUi path={`core/_common/chevron-left-${ends().left ? "grey" : "blue"}-large.svg`} />
        </div>
        <div ref={carousel} data-shadow class={styles["carousel"]} onScroll={recalculatePosition}>
          <For each={body.chooseModeList}>
            {(mode) => (
              <ChooseModeOption
                mode={body.modes.asStrId(mode)}
                label={body.modes.label(mode)}
                module={kind}
                hasFallback={ChooseModeFallback !== undefined}
                host={{ "data-testid": "moduleEditor.chooseOption", ref: onCapture("click", () => onModeChange(mode)) }}
              >
                <Show when={ChooseModeFallback} keyed>
                  {(Fallback) => <Fallback mode={body.modes.asStrId(mode)} />}
                </Show>
              </ChooseModeOption>
            )}
          </For>
        </div>
        <div class={[styles["navButton"], styles["right"]]} data-testid="moduleEditor.chooseNext" onClick={() => scrollBy(1)}>
          <ImgUi path={`core/_common/chevron-right-${ends().right ? "grey" : "blue"}-large.svg`} />
        </div>
      </div>
    </span>
  );
}

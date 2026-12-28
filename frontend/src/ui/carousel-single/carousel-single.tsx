// A row of pages of which one shows at a time (elements/src/core/carousel/single.ts).
//
// Owns: the scroll position. Consumers: the back of a search result. Cases: carousel-single.test.tsx.
import type { JSX } from "@solidjs/web";
import { unwrapSome } from "../../lib/crash";
import { hostAttrs, type HostProps } from "../host";
import styles from "./carousel-single.module.css";

export interface CarouselSingleHandle {
  back(): void;
  forward(): void;
  goToPage(page: number): void;
}

export interface CarouselSingleProps {
  handle?: ((api: CarouselSingleHandle) => void) | undefined;
  /** At every scroll, also when the page is the same one. */
  onActivePageChange?: ((detail: { activePage: number }) => void) | undefined;
  /** The pages; each root carries a `data-slot`. */
  children?: JSX.Element;
  host?: HostProps | undefined;
}

export function CarouselSingle(props: CarouselSingleProps): JSX.Element {
  const attrs = hostAttrs("CarouselSingle", styles["host"], () => props.host);
  let root: HTMLElement | undefined;
  let carousel: HTMLElement | undefined;
  let activePage = 0;
  const goToPage = (page: number): void => unwrapSome(carousel).scroll({ left: page * unwrapSome(root).clientWidth, behavior: "smooth" });
  const onScroll = (): void => {
    activePage = Math.round(unwrapSome(carousel).scrollLeft / unwrapSome(root).clientWidth);
    props.onActivePageChange?.({ activePage });
  };
  props.handle?.({
    back: () => goToPage(activePage - 1),
    forward: () => goToPage(activePage + 1),
    goToPage,
  });
  return (
    <span {...attrs} ref={(element) => (root = element)}>
      <div class={styles["carousel"]} data-shadow ref={(element) => (carousel = element)} onScroll={onScroll}>
        {props.children}
      </div>
    </span>
  );
}

// Back, a page number to type, and Next (elements/src/core/pagination/widget.ts). Consumer: the admin image search, above
// and below the results. Cases: pagination-widget.test.tsx.
//
// Legacy behavior: the page is the input's value attribute, so after the user typed once the box keeps the typed text
// when the page changes (widget.ts:151-152, PB-Q-admin-media-44). The box is sized from the text that was in it before
// the change (widget.ts:101-108).
import type { JSX } from "@solidjs/web";
import { routedEffect, routedOnSettled } from "../../lib/routed";
import { createMutable } from "../../lib/mutable";
import { elementProperty } from "../element-property";
import { hostAttrs, type HostProps } from "../host";
import { ImgUi } from "../img-ui/img-ui";
import styles from "./pagination-widget.module.css";

const STR_BACK = "Back";
const STR_PAGE = "Page";
const STR_OF = "of";
const STR_NEXT = "Next";

export interface PaginationWidgetProps {
  total?: number | undefined;
  /** The current page, from 1. */
  page?: number | undefined;
  /** The wanted page, between 1 and total: a number, or the text of the box as it was typed ("1.5" too). */
  onChange?: ((detail: { value: string }) => void) | undefined;
  host?: HostProps | undefined;
}

export function PaginationWidget(props: PaginationWidgetProps): JSX.Element {
  const root = hostAttrs("PaginationWidget", styles["host"], () => props.host);
  const page = elementProperty(() => props.page ?? 0);
  const total = (): number => props.total ?? 0;
  /** Each typed character sizes the box again. */
  const typed = createMutable(0);
  let input: HTMLInputElement | undefined;

  const resize = (): void => {
    if (input !== undefined) input.style.width = `${input.value.length * 16 + 8}px`;
  };
  const attach = (element: HTMLInputElement): void => {
    input = element;
    element.defaultValue = String(page.get());
  };
  /** The element logged at each render, and rendered a second time to size the box (widget.ts:75-78,109). */
  const log = (): void => console.log(page.get(), page.get() > 1);
  routedOnSettled(() => {
    resize();
    log();
    log();
  });
  routedEffect(
    () => ({ now: page.signal(), total: total(), typed: typed.signal() }),
    ({ now }) => {
      resize();
      if (input !== undefined) input.defaultValue = String(now);
      log();
    },
    { defer: true },
  );

  const change = (target: string): void => {
    const wanted = Number(target);
    if (target.trim() === "" || !(wanted >= 1 && wanted <= total())) return;
    page.setNeq(wanted);
    props.onChange?.({ value: target });
  };

  return (
    <span {...root}>
      <div class={[styles["iconButton"], { [styles["active"] ?? ""]: page.signal() > 1 }]} onClick={() => change(String(page.get() - 1))}>
        <ImgUi path="core/_common/chevron-left-grey.svg" host={{ class: styles["previousIcon"] }} />
        <div>{STR_BACK}</div>
      </div>
      <div class={styles["middle"]}>
        {STR_PAGE}{" "}
        <input
          data-shadow
          ref={attach}
          class={styles["input"]}
          type="number"
          form=""
          onChange={(event) => change(event.currentTarget.value)}
          onInput={() => typed.update((count) => count + 1)}
        />
        {" "}
        {STR_OF}
        <span class={styles["total"]}>{total()}</span>
      </div>
      <div class={[styles["iconButton"], { [styles["active"] ?? ""]: page.signal() < total() }]} onClick={() => change(String(page.get() + 1))}>
        <div>{STR_NEXT}</div>
        <ImgUi path="core/_common/chevron-right-grey.svg" host={{ class: styles["nextIcon"] }} />
      </div>
    </span>
  );
}

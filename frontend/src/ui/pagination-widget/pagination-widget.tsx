// Back, a page number to type, and Next (elements/src/core/pagination/widget.ts). Consumer: the admin image search, above
// and below the results. Cases: pagination-widget.test.tsx.
import type { JSX } from "@solidjs/web";
import { routedEffect, routedMemo } from "../../lib/routed";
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
  /** The wanted page, a whole number between 1 and total. A typed one outside that becomes the nearest. */
  onChange?: ((detail: { value: string }) => void) | undefined;
  host?: HostProps | undefined;
}

export function PaginationWidget(props: PaginationWidgetProps): JSX.Element {
  const root = hostAttrs("PaginationWidget", styles["host"], () => props.host);
  const page = elementProperty(() => props.page ?? 0);
  const total = (): number => props.total ?? 0;
  let input: HTMLInputElement | undefined;

  const resize = (): void => {
    if (input !== undefined) input.style.width = `${input.value.length * 16 + 8}px`;
  };
  const show = (value: number): void => {
    if (input !== undefined) input.value = String(value);
    resize();
  };
  const shownPage = routedMemo(() => page.signal());
  routedEffect(() => shownPage(), show);

  const change = (target: string): void => {
    if (total() < 1) return;
    const typedPage = Math.trunc(Number(target));
    const wanted = target.trim() === "" || Number.isNaN(typedPage) ? page.get() : Math.min(Math.max(typedPage, 1), total());
    show(wanted);
    if (wanted === page.get()) return;
    page.setNeq(wanted);
    props.onChange?.({ value: String(wanted) });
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
          ref={(element) => (input = element)}
          class={styles["input"]}
          type="number"
          form=""
          onChange={(event) => change(event.currentTarget.value)}
          onInput={resize}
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

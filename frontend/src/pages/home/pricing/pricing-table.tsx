// What the plans cost and have (elements/src/entry/home/pricing/table.ts).
//
// Consumers: individual-plans, school-plans. Cases: pricing.test.tsx.
//
// The old element also made the row of the prices for the schools, where its style hid it.
import type { JSX } from "@solidjs/web";
import { For, Match, Show, Switch } from "solid-js";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { FaIcon } from "../../../ui/fa-icon/fa-icon";
import { hostAttrs, type HostProps } from "../../../ui/host";
import { byMonth, discounted, formatPrice, INTERVAL_NAME, type Interval } from "./prices";
import styles from "./pricing-table.module.css";
import { TABLE_ROWS, type Cell, type TableRow } from "./table-rows";

const STR_FREE = "Free";
const STR_FREE_PRICE = "$0.00";
const STR_BASIC = "Basic";
const STR_PRO = "Pro";
const STR_MONTH = "month";
const STR_CUSTOM = "Can’t find a subscription that fits your needs?";
const STR_CONTACT_US = "Contact us";

export interface IndividualPrices {
  readonly interval: Interval;
  /** In cents, before the discounts. */
  readonly basic: number;
  readonly pro: number;
  /** In percent; 0 for none. */
  readonly discountBasic: number;
  readonly discountPro: number;
}

export interface PricingTableProps {
  /** Read once. */
  kind: "individuals" | "schools";
  /** For individuals. */
  prices?: IndividualPrices | undefined;
  /** For individuals; its root carries `data-slot="pricing-message"`. */
  message?: JSX.Element;
  /** The roots carry `data-slot="basic-action"` and "pro-action". */
  basicAction?: JSX.Element;
  proAction?: JSX.Element;
  /** Above the table; its root carries `data-slot="school-head"`. */
  schoolHead?: JSX.Element;
  /** The roots carry `data-slot="learn-more-basic"`, "learn-more-pro" and "learn-more-school". */
  learnMoreBasic?: JSX.Element;
  learnMorePro?: JSX.Element;
  learnMoreSchool?: JSX.Element;
  host?: HostProps | undefined;
}

export function PricingTable(props: PricingTableProps): JSX.Element {
  const root = hostAttrs("PricingTable", styles["host"], () => props.host);
  const { kind } = props;
  return (
    <span {...root} data-kind={kind}>
      <div class={styles["tableWrapper"]}>
        {props.schoolHead}
        <div class={styles["table"]}>
          <Show when={props.prices}>
            {(prices) => (
              <div class={[styles["row"], styles["priceRow"]]} data-color="white" data-begin data-end>
                <div class={[styles["cell"], styles["cellFirst"], styles["cellMessage"]]}>{props.message}</div>
                <div class={[styles["cell"], styles["cellValue"], styles["priceCell"]]}>
                  <div class={styles["planNameLine"]}>
                    <h5 class={styles["planName"]}>{STR_FREE}</h5>
                  </div>
                  <h3 class={styles["planPrice"]}>{STR_FREE_PRICE}</h3>
                </div>
                <PlanCell name={STR_BASIC} interval={prices().interval} price={prices().basic} discount={prices().discountBasic} hasBadge={prices().discountBasic !== 0} action={props.basicAction} />
                {/* Legacy behavior: the badge of Pro shows with a discount on Basic (table.ts:342, PB-Q-home-27). */}
                <PlanCell name={STR_PRO} interval={prices().interval} price={prices().pro} discount={prices().discountPro} hasBadge={prices().discountBasic !== 0} action={props.proAction} isLast />
              </div>
            )}
          </Show>
          <For each={TABLE_ROWS}>
            {(row, at) => <Row row={row} isLast={at() === TABLE_ROWS.length - 1} table={props} />}
          </For>
        </div>
        <p class={styles["customSubscription"]}>
          {STR_CUSTOM}{" "}
          <ButtonRect kind="text" color="blue" href="/home/help">
            {STR_CONTACT_US}
          </ButtonRect>
        </p>
      </div>
    </span>
  );
}

function PlanCell(props: { name: string; interval: Interval; price: number; discount: number; hasBadge: boolean; action: JSX.Element; isLast?: true }): JSX.Element {
  const price = (): number => discounted(props.price, props.discount);
  return (
    <div class={[styles["cell"], styles["cellValue"], styles["priceCell"], { [styles["cellLast"] ?? ""]: props.isLast === true }]}>
      <div class={styles["planNameLine"]}>
        <h5 class={styles["planName"]}>{props.name}</h5>
        <Show when={props.hasBadge}>
          <span class={styles["discountPercentage"]}>{`-${props.discount}%`}</span>
        </Show>
      </div>
      <h6 class={styles["planPriceOriginal"]}>{props.discount === 0 ? "" : formatPrice(props.price)}</h6>
      <h3 class={styles["planPrice"]}>{formatPrice(price())}</h3>
      <p class={styles["frequency"]}>{INTERVAL_NAME[props.interval]}</p>
      <Show when={props.interval === "annually" && price() !== 0}>
        <p class={styles["monthlyPrice"]}>{formatPrice(byMonth(price()))} / {STR_MONTH}</p>
      </Show>
      {props.action}
    </div>
  );
}

/** One row: its header, and the cells of the plans of this table. */
function Row(props: { row: TableRow; isLast: boolean; table: PricingTableProps }): JSX.Element {
  const { row, table } = props;
  const isSchools = table.kind === "schools";
  const cells = isSchools ? [row.school] : row.individuals;
  const header = isSchools && row.individualsOnly === true ? "" : row.header;
  return (
    <div class={[styles["row"], { [styles["rowLast"] ?? ""]: props.isLast }]} data-color={row.color} data-begin={row.begin === true ? "" : undefined} data-end={row.end === true ? "" : undefined}>
      <Show when={header !== undefined} fallback={<div class={[styles["cell"], styles["cellFirst"], styles["cellEmpty"]]} />}>
        <div class={[styles["cell"], styles["cellFirst"], styles["cellHeader"]]}>
          <Show when={row.isTitle === true && header !== ""} fallback={header}>
            <h4 class={styles["groupTitle"]}>{header}</h4>
          </Show>
        </div>
      </Show>
      <For each={cells}>
        {(cell, at) => (
          <div class={[styles["cell"], styles[cell === "empty" ? "cellEmpty" : "cellValue"], { [styles["cellLast"] ?? ""]: at() === cells.length - 1 }]}>
            <CellContent cell={cell} table={table} />
          </div>
        )}
      </For>
    </div>
  );
}

function CellContent(props: { cell: Cell; table: PricingTableProps }): JSX.Element {
  const { cell, table } = props;
  if (cell === "empty") return null;
  if (cell === "check") return <FaIcon icon="fa-solid fa-check" />;
  if (cell === "dash") return <FaIcon icon="fa-solid fa-dash" />;
  if ("text" in cell) {
    return (
      <For each={cell.text.split("\n")}>
        {(line, at) => (
          <>
            <Show when={at() > 0}>
              <br />
            </Show>
            {line}
          </>
        )}
      </For>
    );
  }
  return (
    <Switch>
      <Match when={cell.slot === "basic"}>{table.learnMoreBasic}</Match>
      <Match when={cell.slot === "pro"}>{table.learnMorePro}</Match>
      <Match when={cell.slot === "school"}>{table.learnMoreSchool}</Match>
    </Switch>
  );
}

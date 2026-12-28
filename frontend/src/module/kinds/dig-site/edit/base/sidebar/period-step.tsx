// The first step's sidebar: when and where the dig is, in the teacher's words, and the landscape around it.
//
// Consumers: ./sidebar.tsx. Cases: ../../editor.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import type { DigSiteLandscape } from "../../../../../../contract/index";
import type { SidebarState } from "../../../../../groups/design/edit/kind/base/sidebar/state";
import { ModuleSidebarBody } from "../../../../../shell/edit/components/module-sidebar-body";
import { TextField } from "../../../../../shell/edit/components/text-field";
import { scenePreviewUrl } from "../../../common/models";
import { changePeriod, hasPeriod, type Base } from "../state";
import styles from "./steps.module.css";

const STR_NAME = "Time period";
const STR_NAME_HINT = "The Middle Ages";
const STR_DATES = "Dates";
const STR_DATES_HINT = "900 to 1492";
const STR_LOCATION = "Location of the dig";
const STR_LOCATION_HINT = "Toledo, Spain";
const STR_LANDSCAPE = "What students see around them";
const STR_NAME_FIRST = "Give your period a name to go on.";
const STR_REWORD = "You can reword these, but the artifacts stay the same. For another period, choose it on the right.";
const STR_LANDSCAPES: readonly { readonly landscape: DigSiteLandscape; readonly STR_NAME: string }[] = [
  { landscape: "JerusalemUnderground", STR_NAME: "Jerusalem underground" },
  { landscape: "Desert", STR_NAME: "Desert" },
  { landscape: "Hills", STR_NAME: "Hills" },
  { landscape: "Coast", STR_NAME: "Sea coast" },
];

const MAX_TEXT = 60;

export function PeriodStep(props: { readonly sidebar: SidebarState<Base> }): JSX.Element {
  const { base } = untrack(() => props.sidebar);
  const { period, starter } = base;
  return (
    <ModuleSidebarBody>
      <div class={styles["step"]}>
        <TextField label={STR_NAME} placeholder={STR_NAME_HINT} max={MAX_TEXT} testId="digSite.periodName" value={period.signal().name} onText={(name, isSmall) => changePeriod(base, { name }, isSmall)} />
        <Show when={!hasPeriod(period.signal())}>
          <p class={styles["note"]} role="status">{STR_NAME_FIRST}</p>
        </Show>
        <TextField label={STR_DATES} placeholder={STR_DATES_HINT} max={MAX_TEXT} testId="digSite.periodDates" value={period.signal().dates} onText={(dates, isSmall) => changePeriod(base, { dates }, isSmall)} />
        <TextField label={STR_LOCATION} placeholder={STR_LOCATION_HINT} max={MAX_TEXT} testId="digSite.periodLocation" value={period.signal().location} onText={(location, isSmall) => changePeriod(base, { location }, isSmall)} />
        <Show when={starter.signal() !== "Own"}>
          <p class={styles["note"]}>{STR_REWORD}</p>
        </Show>
        <section aria-label={STR_LANDSCAPE}>
          <h3 class={styles["heading"]}>{STR_LANDSCAPE}</h3>
          <div class={styles["landscapes"]}>
            <For each={STR_LANDSCAPES}>
              {({ landscape, STR_NAME: name }) => (
                <button
                  type="button"
                  class={styles["landscape"]}
                  aria-pressed={period.signal().landscape === landscape ? "true" : "false"}
                  data-testid="digSite.landscape"
                  onClick={() => {
                    if (period.get().landscape !== landscape) changePeriod(base, { landscape });
                  }}
                >
                  <img src={scenePreviewUrl(landscape)} alt="" />
                  {name}
                </button>
              )}
            </For>
          </div>
        </section>
      </div>
    </ModuleSidebarBody>
  );
}

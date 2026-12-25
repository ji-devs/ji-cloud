// The JIGs with student codes, each with its first codes (frontend/apps/crates/entry/classroom/src/codes/jigs/dom.rs).
//
// Consumers: pages/classroom/codes. Cases: jigs.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { JigCodeResponse, JigId, JigWithCodes, Route } from "../../../contract/index";
import { jigCodeToString, linkProps } from "../../../lib/routes";
import { AssetCard } from "../../../ui/asset-card/asset-card";
import { FaIcon } from "../../../ui/fa-icon/fa-icon";
import styles from "./jigs.module.css";
import { createJigsState, loadData } from "./state";

const STR_CODES = "Codes";
const STR_SEE_ALL = "See all";

/** Legacy behavior: nothing tells that a JIG has more codes (codes/jigs/dom.rs:65, PB-Q-classroom-06). */
const MAX_CODES = 5;

export function Jigs(): JSX.Element {
  const state = createJigsState();
  loadData(state);
  return (
    <div data-component="Jigs">
      <div>
        <Show when={state.jigs.signal()} keyed fallback={<progress />}>
          {(jigs) => (
            <div class={styles["jigs"]} data-slot="jigs">
              <For each={jigs}>{(jig) => <JigCard jig={jig} />}</For>
            </div>
          )}
        </Show>
      </div>
    </div>
  );
}

// Legacy behavior: the author's link of the asset card lies inside the card's link (codes/jigs/dom.rs:47-54,
// PB-Q-classroom-30).
function JigCard(props: { jig: JigWithCodes }): JSX.Element {
  const { jig, codes } = props.jig;
  const jigRoute: Route = { Classroom: { Codes: { JigCodes: jig.id } } };
  return (
    <div class={styles["jigCard"]} data-slot="jig-card">
      <a class={styles["link"]} {...linkProps(jigRoute)}>
        {/* Legacy behavior: this bundle does not define the element of the ages, so the card has an empty box in their place and
            still asks for the metadata (elements/src/_bundles/classroom/imports.ts:1, PB-Q-classroom-38). */}
        <AssetCard asset={{ jig }} dense bottomIndicator="Author" borderless emptyAges />
      </a>
      <section class={styles["codeSection"]}>
        <h4 class={styles["codesTitle"]}>{STR_CODES}</h4>
        <div class={styles["codes"]}>
          {/* Legacy behavior: an empty header (codes/jigs/dom.rs:62-64, PB-Q-classroom-26). */}
          <div class={styles["header"]} />
          <For each={codes.slice(0, MAX_CODES)}>{(code) => <CodeLink jigId={jig.id} code={code} />}</For>
        </div>
        <a class={styles["moreCodes"]} data-slot="more-codes" {...linkProps(jigRoute)}>
          {STR_SEE_ALL}
          <FaIcon icon="fa-solid fa-angles-right" />
        </a>
      </section>
    </div>
  );
}

function CodeLink(props: { jigId: JigId; code: JigCodeResponse }): JSX.Element {
  const { jigId, code } = props;
  return (
    <a class={[styles["link"], styles["code"]]} data-slot="code" {...linkProps({ Classroom: { Codes: { JigCodeSession: [jigId, code.index] } } })}>
      <div class={styles["cell"]}>{code.name ?? ""}</div>
      <div class={styles["cell"]}>{jigCodeToString(code.index)}</div>
    </a>
  );
}

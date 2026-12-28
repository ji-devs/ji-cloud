// The JIGs with student codes, each with its first codes (frontend/apps/crates/entry/classroom/src/codes/jigs/dom.rs).
//
// Consumers: pages/classroom/codes. Cases: jigs.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { JigCodeResponse, JigId, JigWithCodes, Route } from "../../../contract/index";
import { jigCodeToString, linkProps } from "../../../lib/routes";
import { AssetCard } from "../../../ui/asset-card/asset-card";
import { FaIcon } from "../../../ui/fa-icon/fa-icon";
import { PageFailed } from "../../../ui/page-message/page-message";
import styles from "./jigs.module.css";
import { createJigsState, loadData } from "./state";

const STR_CODES = "Codes";
const STR_SEE_ALL = "See all";

const STR_NO_NAME = "No name";

/** The card names this many; "See all" tells how many there are. */
const MAX_CODES = 5;

export function Jigs(): JSX.Element {
  const state = createJigsState();
  loadData(state);
  return (
    <div data-component="Jigs">
      <div>
        <Show when={state.jigs.signal()} keyed fallback={<Show when={state.hasFailed.signal()} fallback={<progress />}><PageFailed onRetry={() => loadData(state)} /></Show>}>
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

function JigCard(props: { jig: JigWithCodes }): JSX.Element {
  const { jig, codes } = props.jig;
  const jigRoute: Route = { Classroom: { Codes: { JigCodes: jig.id } } };
  return (
    <div class={styles["jigCard"]} data-slot="jig-card">
      <a class={styles["link"]} {...linkProps(jigRoute)}>
        <AssetCard asset={{ jig }} dense bottomIndicator="Author" borderless />
      </a>
      <section class={styles["codeSection"]}>
        <h4 class={styles["codesTitle"]}>{STR_CODES}</h4>
        <div class={styles["codes"]}>
          <For each={codes.slice(0, MAX_CODES)}>{(code) => <CodeLink jigId={jig.id} code={code} />}</For>
        </div>
        <a class={styles["moreCodes"]} data-slot="more-codes" {...linkProps(jigRoute)}>
          {codes.length > MAX_CODES ? `${STR_SEE_ALL} (${codes.length})` : STR_SEE_ALL}
          <FaIcon icon="fa-solid fa-angles-right" />
        </a>
      </section>
    </div>
  );
}

function CodeLink(props: { jigId: JigId; code: JigCodeResponse }): JSX.Element {
  const { jigId, code } = props;
  const hasName = (code.name ?? "").trim() !== "";
  return (
    <a class={[styles["link"], styles["code"]]} data-slot="code" {...linkProps({ Classroom: { Codes: { JigCodeSession: [jigId, code.index] } } })}>
      <div class={[styles["cell"], hasName ? undefined : styles["noName"]]}>{hasName ? code.name : STR_NO_NAME}</div>
      <div class={styles["cell"]}>{jigCodeToString(code.index)}</div>
    </a>
  );
}

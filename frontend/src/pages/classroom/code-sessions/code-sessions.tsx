// The sessions of one student code: the header with the code's links, the table of sessions and, for an Assess & Review
// JIG, the table of its questions (frontend/apps/crates/entry/classroom/src/codes/jig_code_sessions/dom.rs).
//
// Consumers: pages/classroom/codes. Cases: code-sessions.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { JigCode, JigId } from "../../../contract/index";
import { writeText } from "../../../lib/clipboard";
import { pagesUrl } from "../../../lib/env";
import { onCapture } from "../../../lib/listen";
import { emitted, routedMemo } from "../../../lib/routed";
import { jigCodeToString, onClickGoTo, routeToString } from "../../../lib/routes";
import { SETTINGS } from "../../../lib/settings";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { FaButton } from "../../../ui/fa-button/fa-button";
import { FaIcon } from "../../../ui/fa-icon/fa-icon";
import { PlayerPopup } from "../../../ui/player-popup/player-popup";
import { QrDialog } from "../../../ui/qr-dialog/qr-dialog";
import styles from "./code-sessions.module.css";
import { questionRows, QuestionsTable } from "./questions-table";
import { SessionsTable, tableData } from "./sessions-table";
import { createCodeSessionsState, exportSessions, loadData, showQrCode, type CodeSessionsState } from "./state";

const STR_BACK = "Back";
const STR_COPY_CODE = "Copy code";
const STR_COPY_LINK = "Copy link";
const STR_PREVIEW = "Preview JIG";
const STR_SHOW_QR_CODE = "Show QR code";
const STR_EXPORT = "Export CSV";
/** Legacy behavior: the same host in every environment, unlike the copied link (dom.rs:85, PB-Q-classroom-10). */
const STR_HOST = "jigzi.org";

export interface CodeSessionsProps {
  /** Both are read once. */
  jigId: JigId;
  code: JigCode;
}

export function CodeSessions(props: CodeSessionsProps): JSX.Element {
  const state = createCodeSessionsState(props.jigId, props.code);
  loadData(state);
  // Legacy behavior: the table is built again when the sessions arrive after the JIG, so an open row closes
  // (dom.rs:450-461, PB-Q-classroom-18).
  const table = routedMemo(() => {
    const jig = state.jig.signal();
    const sessions = state.sessions.signal();
    return jig === null ? undefined : tableData(jig, sessions);
  });
  const questions = routedMemo(() => {
    const bank = state.bank.signal();
    const sessions = state.sessions.signal();
    return bank === null ? undefined : questionRows(bank.bank, sessions);
  });
  return (
    <div class={styles["host"]} data-component="CodeSessions">
      <Header state={state} />
      <Show when={emitted(table)} keyed fallback={<progress />}>
        {(data) => <SessionsTable data={data} />}
      </Show>
      <Show when={emitted(questions)} keyed>
        {(rows) => <QuestionsTable rows={rows} />}
      </Show>
      <Show when={state.isPreviewOpen.signal()}>
        <PlayerPopup assetId={{ jigId: state.jigId }} onClose={() => state.isPreviewOpen.set(false)} />
      </Show>
      <Show when={state.qrCode.signal()} keyed>
        {({ jigName, codeName }) => (
          // Legacy behavior: the dialog sits in a component host that is an empty grid item, so the page is one 10px gap longer while it is open (PB-Q-classroom-39, jig_code_sessions/dom.rs:151-155).
          <div>
            <QrDialog code={jigCodeToString(state.code)} jigName={jigName} codeName={codeName} onClose={() => state.qrCode.set(null)} />
          </div>
        )}
      </Show>
    </div>
  );
}

function Header(props: { state: CodeSessionsState }): JSX.Element {
  const { state } = props;
  const code = jigCodeToString(state.code);
  const studentPath = routeToString({ Kids: { StudentCode: code } });
  return (
    <header class={styles["header"]} data-slot="header">
      <ButtonRect kind="text" color="blue" host={{ class: styles["backButton"], ref: onClickGoTo({ Classroom: { Codes: { JigCodes: state.jigId } } }) }}>
        <FaIcon icon="fa-regular fa-chevron-left" />
        {STR_BACK}
      </ButtonRect>
      {/* Legacy behavior: a copy shows no sign of success or failure (dom.rs:63-65, 91-94, PB-Q-classroom-21). */}
      <h2 class={styles["code"]}>
        {code}
        <FaButton
          icon="fa-regular fa-copy"
          host={{ class: styles["copy"], title: STR_COPY_CODE, "data-slot": "copy-code", ref: onCapture("click", () => writeText(code)) }}
        />
      </h2>
      <h3 class={styles["jigName"]}>{state.jig.signal()?.jig.jigData.displayName ?? ""}</h3>
      <ButtonRect color="blue" kind="outline" host={{ class: styles["previewButton"], ref: onCapture("click", () => state.isPreviewOpen.set(true)) }}>
        {STR_PREVIEW}
      </ButtonRect>
      <p class={styles["codeLink"]}>
        {STR_HOST}
        {studentPath}
        <FaButton
          icon="fa-regular fa-copy"
          host={{
            class: styles["copy"],
            title: STR_COPY_LINK,
            "data-slot": "copy-link",
            ref: onCapture("click", () => writeText(pagesUrl(SETTINGS.remoteTarget) + studentPath)),
          }}
        />
      </p>
      <div class={styles["exportAndQr"]}>
        <ButtonRect color="blue" kind="text" host={{ ref: onCapture("click", () => showQrCode(state)) }}>
          {STR_SHOW_QR_CODE}
        </ButtonRect>
        <ButtonRect color="blue" kind="text" host={{ ref: onCapture("click", () => exportSessions(state)) }}>
          {STR_EXPORT}
        </ButtonRect>
      </div>
    </header>
  );
}

// The sessions of one student code: the header with the code's links, the table of sessions and, for an Assess & Review
// JIG, the table of its questions (frontend/apps/crates/entry/classroom/src/codes/jig_code_sessions/dom.rs).
//
// Consumers: pages/classroom/codes. Cases: code-sessions.test.tsx.
import type { JSX } from "@solidjs/web";
import { Match, Show, Switch } from "solid-js";
import type { JigCode, JigId } from "../../../contract/index";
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
import { copyWithToast } from "../../../ui/toasts/copy";
import { PageFailed, PageNotFound } from "../../../ui/page-message/page-message";
import styles from "./code-sessions.module.css";
import { questionRows, QuestionsTable } from "./questions-table";
import { SessionsTable, tableData } from "./sessions-table";
import { createCodeSessionsState, exportSessions, loadData, showQrCode, type CodeSessionsState } from "./state";

const STR_BACK = "Back";
const STR_COPY_CODE = "Copy code";
const STR_COPY_LINK = "Copy link";
const STR_PREVIEW = "Preview JIG";
const STR_SHOW_QR_CODE = "Show QR code";
const STR_EXPORT = "Export to Excel";
const STR_COPIED_CODE = "Code copied";
const STR_COPIED_LINK = "Link copied";

export interface CodeSessionsProps {
  /** Both are read once. */
  jigId: JigId;
  code: JigCode;
}

export function CodeSessions(props: CodeSessionsProps): JSX.Element {
  const state = createCodeSessionsState(props.jigId, props.code);
  loadData(state);
  const table = routedMemo(() => {
    const jig = state.jig.signal();
    const sessions = state.sessions.signal();
    return jig === null || sessions === null ? undefined : tableData(jig, sessions);
  });
  const questions = routedMemo(() => {
    const bank = state.bank.signal();
    const sessions = state.sessions.signal();
    return bank === null || sessions === null ? undefined : questionRows(bank.bank, sessions);
  });
  return (
    <div class={styles["host"]} data-component="CodeSessions">
      <Switch>
        <Match when={state.status.signal() === "notFound"}>
          <PageNotFound />
        </Match>
        <Match when={state.status.signal() === "failed"}>
          <PageFailed onRetry={() => loadData(state)} />
        </Match>
        <Match when={state.status.signal() === "shown"}>
          <Header state={state} />
          <Show when={emitted(table)} keyed fallback={<progress />}>
            {(data) => <SessionsTable data={data} />}
          </Show>
          <Show when={emitted(questions)} keyed>
            {(rows) => <QuestionsTable rows={rows} />}
          </Show>
        </Match>
      </Switch>
      <Show when={state.isPreviewOpen.signal()}>
        <PlayerPopup assetId={{ jigId: state.jigId }} onClose={() => state.isPreviewOpen.set(false)} />
      </Show>
      <Show when={state.qrCode.signal()} keyed>
        {({ jigName, codeName }) => (
          <QrDialog code={jigCodeToString(state.code)} jigName={jigName} codeName={codeName} onClose={() => state.qrCode.set(null)} />
        )}
      </Show>
    </div>
  );
}

function Header(props: { state: CodeSessionsState }): JSX.Element {
  const { state } = props;
  const code = jigCodeToString(state.code);
  const host = pagesUrl(SETTINGS.remoteTarget);
  const studentPath = routeToString({ Kids: { StudentCode: code } });
  return (
    <header class={styles["header"]} data-slot="header">
      <ButtonRect kind="text" color="blue" host={{ class: styles["backButton"], ref: onClickGoTo({ Classroom: { Codes: { JigCodes: state.jigId } } }) }}>
        <FaIcon icon="fa-regular fa-chevron-left" />
        {STR_BACK}
      </ButtonRect>
      <h2 class={styles["code"]}>
        {code}
        <FaButton
          icon="fa-regular fa-copy"
          host={{ class: styles["copy"], title: STR_COPY_CODE, "data-slot": "copy-code", ref: onCapture("click", () => void copyWithToast(code, STR_COPIED_CODE)) }}
        />
      </h2>
      <h3 class={styles["jigName"]}>{state.jig.signal()?.jig.jigData.displayName ?? ""}</h3>
      <ButtonRect color="blue" kind="outline" host={{ class: styles["previewButton"], ref: onCapture("click", () => state.isPreviewOpen.set(true)) }}>
        {STR_PREVIEW}
      </ButtonRect>
      <p class={styles["codeLink"]}>
        {host.replace(/^https?:\/\//, "")}
        {studentPath}
        <FaButton
          icon="fa-regular fa-copy"
          host={{
            class: styles["copy"],
            title: STR_COPY_LINK,
            "data-slot": "copy-link",
            ref: onCapture("click", () => void copyWithToast(host + studentPath, STR_COPIED_LINK)),
          }}
        />
      </p>
      <div class={styles["exportAndQr"]}>
        <ButtonRect color="blue" kind="text" disabled={state.codeResponse.signal() === null || state.jig.signal() === null} host={{ ref: onCapture("click", () => showQrCode(state)) }}>
          {STR_SHOW_QR_CODE}
        </ButtonRect>
        <ButtonRect
          color="blue"
          kind="text"
          disabled={state.codeResponse.signal() === null || state.jig.signal() === null || state.sessions.signal() === null}
          host={{ ref: onCapture("click", () => exportSessions(state)) }}
        >
          {STR_EXPORT}
        </ButtonRect>
      </div>
    </header>
  );
}

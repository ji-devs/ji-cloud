// The questions of an Assess & Review JIG over every session of a code
// (frontend/apps/crates/entry/classroom/src/codes/jig_code_sessions/dom.rs render_questions_signal).
//
// Consumers: code-sessions. Cases: code-sessions.test.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import type { JigCodeSessionResponse, QuestionBank } from "../../../contract/index";
import { firstTryPercent, questionStats } from "../../../lib/assess-review";
import styles from "./questions-table.module.css";

const STR_TITLE = "Questions (all sessions of this code)";
const STR_COLUMNS = ["Question", "Answer", "Plays", "Right on the first try"] as const;
const STR_NO_PLAYS = "—";

export interface QuestionRow {
  readonly question: string;
  readonly answer: string;
  readonly plays: string;
  readonly firstTry: string;
}

/** The rows of the bank's questions. A session without its record is skipped. */
export function questionRows(bank: QuestionBank, sessions: readonly JigCodeSessionResponse[]): readonly QuestionRow[] {
  const stats = questionStats(sessions.flatMap(({ info }) => (info === null ? [] : [info])));
  return bank.questions.map(({ id, question, answer }) => {
    const stat = stats.get(id) ?? { plays: 0, firstTry: 0 };
    const percent = firstTryPercent(stat);
    return { question, answer, plays: String(stat.plays), firstTry: percent === undefined ? STR_NO_PLAYS : `${percent}%` };
  });
}

export function QuestionsTable(props: { rows: readonly QuestionRow[] }): JSX.Element {
  return (
    <section data-slot="questions">
      <h3 class={styles["title"]}>{STR_TITLE}</h3>
      <div class={styles["table"]}>
        <div class={styles["header"]}>
          <For each={STR_COLUMNS}>{(label, at) => <div class={[styles["cell"], at() === 0 ? undefined : styles["divided"]]}>{label}</div>}</For>
        </div>
        <For each={props.rows}>
          {(row) => (
            <div class={styles["question"]} data-slot="question">
              <div class={styles["cell"]} dir="auto">
                {row.question}
              </div>
              <div class={[styles["cell"], styles["divided"]]} dir="auto">
                {row.answer}
              </div>
              <div class={[styles["cell"], styles["divided"], styles["number"]]}>{row.plays}</div>
              <div class={[styles["cell"], styles["divided"], styles["number"]]}>{row.firstTry}</div>
            </div>
          )}
        </For>
      </div>
    </section>
  );
}

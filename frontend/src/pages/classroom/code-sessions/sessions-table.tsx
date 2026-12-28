// The table of a code's sessions: one row per session with the points of each activity; an open row shows the results
// (frontend/apps/crates/entry/classroom/src/codes/jig_code_sessions/dom.rs render_loaded).
//
// Consumers: code-sessions. Cases: code-sessions.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { JigCodeSessionResponse, JigId, JigPlaySessionModule, LiteModule, ModuleResponse } from "../../../contract/index";
import { hourMinute, yearMonthDay } from "../../../lib/date-formatters";
import { jigPlaySessionModuleStableId, modulePoints, newJigPlaySession, percentText, pointsText, sessionPoints } from "../../../lib/jig-codes";
import { onCapture, onWindowCapture } from "../../../lib/listen";
import { createMutable } from "../../../lib/mutable";
import { emitted, routedMemo } from "../../../lib/routed";
import { FaIcon } from "../../../ui/fa-icon/fa-icon";
import { ModuleThumbnail } from "../../../ui/module-thumbnail/module-thumbnail";
import { moduleTitles } from "./results-file";
import { sessionResults } from "./results";
import { SessionDetails } from "./session-details";
import styles from "./sessions-table.module.css";
import type { JigWithModules } from "./state";

const STR_STUDENT_NAME = "Student Name";
const STR_STARTED = "Started";
const STR_ENDED = "Ended";
const STR_TOTAL = "Total";
const STR_VISITED = "Visited";

/** One activity of a session. */
interface SessionCell {
  /** Absent when it could not be loaded. */
  readonly module: ModuleResponse | undefined;
  /** Absent when the student did not finish the activity. */
  readonly played: { readonly record: JigPlaySessionModule; readonly points: string } | undefined;
  readonly isVisited: boolean;
}

interface SessionRow {
  readonly playersName: string;
  readonly startedAt: string;
  readonly finishedAt: string | null;
  readonly cells: readonly SessionCell[];
  readonly percent: string;
  readonly points: string;
  /** The JIG was published again after the session. */
  readonly isUpdatedSince: boolean;
}

export interface TableData {
  readonly jigId: JigId;
  readonly modules: readonly LiteModule[];
  /** One for each of the modules. */
  readonly titles: readonly string[];
  readonly rows: readonly SessionRow[];
}

/** Whether an RFC 3339 time in UTC is later than another; Date keeps only its milliseconds. */
function isLater(time: string, other: string): boolean {
  const difference = Date.parse(time) - Date.parse(other);
  if (difference !== 0) return difference > 0;
  const fraction = (text: string): string => (/\.(\d+)/.exec(text)?.[1] ?? "").padEnd(9, "0");
  return fraction(time) > fraction(other);
}

/** What the table shows. A play without a record keeps its row, with empty cells. */
export function tableData(jigWithModules: JigWithModules, sessions: readonly JigCodeSessionResponse[]): TableData {
  const { jig, modules } = jigWithModules;
  const rows = sessions.map((session): SessionRow => {
    const info = session.info ?? newJigPlaySession();
    const total = sessionPoints(info);
    const records = new Map(info.modules.map((module) => [jigPlaySessionModuleStableId(module), module]));
    const { finished_at: finishedAt } = session;
    return {
      playersName: session.players_name ?? "",
      startedAt: session.started_at,
      finishedAt,
      cells: jig.jigData.modules.map(({ stable_id: id }) => {
        const module = modules.get(id);
        const record = records.get(id);
        return { module, played: record === undefined ? undefined : { record, points: pointsText(modulePoints(record)) }, isVisited: info.visited.includes(id) };
      }),
      percent: percentText(total),
      points: pointsText(total),
      isUpdatedSince: jig.publishedAt !== null && finishedAt !== null && isLater(jig.publishedAt, finishedAt),
    };
  });
  return { jigId: jig.id, modules: jig.jigData.modules, titles: moduleTitles(jigWithModules), rows };
}

/** Dragging the head of the table with the mouse scrolls it sideways. The text of the rows can be selected. */
function createDragScroll(): { table: (element: HTMLElement) => void; handle: (element: HTMLElement) => void } {
  let table: HTMLElement | undefined;
  let isDragging = false;
  const stop = (): void => {
    isDragging = false;
  };
  onWindowCapture("pointerup", stop);
  onWindowCapture("pointercancel", stop);
  onWindowCapture("pointermove", (event) => {
    if (isDragging && table !== undefined) table.scrollLeft -= event.movementX;
  });
  return {
    table: (element) => {
      table = element;
    },
    // A finger scrolls the table by itself.
    handle: onCapture("pointerdown", (event) => {
      isDragging = event.pointerType !== "touch";
    }),
  };
}

export function SessionsTable(props: { data: TableData }): JSX.Element {
  const { jigId, modules, titles, rows } = props.data;
  const drag = createDragScroll();
  return (
    <div class={styles["table"]} data-slot="table" ref={drag.table} style={modules.length === 0 ? {} : { "--module-columns": `repeat(${modules.length}, 1fr)` }}>
      <div class={styles["header"]} data-slot="table-header" ref={drag.handle}>
        <div class={styles["cell"]} />
        <div class={styles["cell"]}>{STR_STUDENT_NAME}</div>
        <div class={styles["cell"]}>{STR_STARTED}</div>
        <div class={styles["cell"]}>{STR_ENDED}</div>
        <For each={titles}>{(title) => <div class={styles["cell"]}>{title}</div>}</For>
        <div class={styles["cell"]}>{STR_TOTAL}</div>
      </div>
      <div class={styles["thumbnails"]} data-slot="thumbnails" ref={drag.handle}>
        <div class={styles["cell"]} />
        <div class={[styles["cell"], styles["divided"]]} />
        <div class={[styles["cell"], styles["divided"]]} />
        <div class={[styles["cell"], styles["divided"]]} />
        <For each={modules}>
          {(module) => (
            <div class={[styles["cell"], styles["divided"]]}>
              <div class={styles["thumbnail"]}>
                <ModuleThumbnail assetId={{ jigId }} module={module} fallback="Module" draftOrLive="live" host={{ "data-slot": "image" }} />
              </div>
            </div>
          )}
        </For>
        <div class={[styles["cell"], styles["divided"]]} />
      </div>
      <For each={rows}>{(row) => <Session row={row} />}</For>
    </div>
  );
}

function Session(props: { row: SessionRow }): JSX.Element {
  const { row } = props;
  const isOpen = createMutable(false);
  return (
    <div class={[styles["session"], isOpen.signal() ? styles["open"] : undefined]} data-slot="session" data-open={isOpen.signal() ? "" : undefined}>
      <div class={styles["cell"]} ref={onCapture("click", () => isOpen.set(!isOpen.get()))}>
        <FaIcon icon="fa-regular fa-angle-right" host={{ class: styles["openIcon"] }} />
      </div>
      <div class={[styles["cell"], styles["divided"]]}>{row.playersName}</div>
      <Time time={row.startedAt} />
      <Time time={row.finishedAt} />
      <For each={row.cells}>{(cell) => <Activity cell={cell} isOpen={isOpen.signal()} isUpdatedSince={row.isUpdatedSince} />}</For>
      <div class={[styles["cell"], styles["divided"], styles["total"]]}>
        <span>{row.percent}</span>
        <span>{row.points}</span>
      </div>
    </div>
  );
}

function Time(props: { time: string | null }): JSX.Element {
  const { time } = props;
  return (
    <div class={[styles["cell"], styles["divided"], styles["time"]]}>
      {time === null ? "" : yearMonthDay(time)}
      <br />
      {time === null ? "" : hourMinute(time)}
    </div>
  );
}

function Activity(props: { cell: SessionCell; isOpen: boolean; isUpdatedSince: boolean }): JSX.Element {
  const { module, played, isVisited } = props.cell;
  const results = routedMemo(() => (props.isOpen && played !== undefined ? sessionResults(module, played.record) : undefined));
  return (
    <div class={[styles["cell"], styles["divided"]]} title={played === undefined && isVisited ? STR_VISITED : undefined}>
      {played?.points}
      <Show when={emitted(results)} keyed>
        {(blocks) => <SessionDetails blocks={blocks} isUpdatedSince={props.isUpdatedSince} />}
      </Show>
      <Show when={played === undefined && isVisited}>
        <FaIcon icon="fa-solid fa-check" host={{ class: styles["visitedIcon"] }} />
      </Show>
    </div>
  );
}

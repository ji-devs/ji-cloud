// The state of one course player and what changes it (frontend/apps/crates/entry/asset/play/src/course: state.rs,
// actions.rs, player_main and player_popup).
//
// Owns: the course, the open unit, the page of the unit buttons and the units that were played. Consumers:
// course-player, course-landing, unit-popup. Cases: state.test.ts, course-player.test.tsx.
import type { CoursePlayerOptions, CourseId, CourseResponse, CourseUnit, CourseUnitId } from "../../../../contract/index";
import { createAsyncLoader } from "../../../../lib/async-loader";
import { index, panic } from "../../../../lib/crash";
import { postToPlayerPopup } from "../../../../lib/iframe";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import { canPlayCourse } from "../../../../lib/paywall";
import { dialogPlay } from "../../../../ui/paywall-dialog/paywall-dialog";
import { isInFrame } from "../jig/in-frame";

export const UNITS_PER_PAGE = 10;
const MAX_DESCRIPTION_BYTES = 100;

const STR_PREMIUM = `
                                Looking to view a premium course?
                                Upgrade now for UNLIMITED JIGs and resources.
                            `;

export interface CoursePlayerState {
  readonly courseId: CourseId;
  /** The unit of the URL. */
  readonly startUnitId: CourseUnitId | null;
  readonly options: CoursePlayerOptions;
  /** null until it has loaded, and for good when the person may not play it. */
  readonly course: Mutable<CourseResponse | null>;
  /** The index of the unit in the popup. */
  readonly activeUnit: Mutable<number | null>;
  readonly playedUnits: Mutable<ReadonlySet<number>>;
  /** The page of unit buttons in the popup; null counts as the first. */
  readonly currentPage: Mutable<number | null>;
}

export function createCoursePlayerState(courseId: CourseId, startUnitId: CourseUnitId | null, options: CoursePlayerOptions): CoursePlayerState {
  return {
    courseId,
    startUnitId,
    options,
    course: createMutable<CourseResponse | null>(null),
    activeUnit: createMutable<number | null>(null),
    playedUnits: createMutable<ReadonlySet<number>>(new Set()),
    currentPage: createMutable<number | null>(null),
  };
}

export function loadData(state: CoursePlayerState): void {
  // Not cancelled on removal: the task holds the state (actions.rs:19).
  createAsyncLoader().load(async (run, client) => {
    const path = { course_id: state.courseId };
    const answer = await run(state.options.draft_or_live === "Live" ? client.noAuth("course.GetLive", path) : client.noAuth("course.GetDraft", path));
    if (!answer.ok) return panic("not yet implemented");
    const course = answer.value;
    if (!canPlayCourse(course.adminData.premium)) {
      dialogPlay(STR_PREMIUM);
      return;
    }
    // Legacy behavior: the unit of the URL opens without counting as played, and the buttons stay on their first page
    // (frontend/apps/crates/entry/asset/play/src/course/actions.rs:49-55, PB-Q-asset-play-27).
    const start = course.courseData.units.findIndex(({ id }) => id === state.startUnitId);
    if (start !== -1) state.activeUnit.setNeq(start);
    state.course.set(course);
  });
}

function markPlayed(state: CoursePlayerState, unit: number): void {
  state.playedUnits.update((played) => new Set([...played, unit]));
}

/**
 * Legacy behavior: the page around the player is not told to hide its X
 * (frontend/apps/crates/entry/asset/play/src/course/player_main/dom.rs:106-110, PB-Q-asset-play-29).
 */
export function playFirstUnit(state: CoursePlayerState): void {
  state.activeUnit.set(0);
  markPlayed(state, 0);
}

export function playUnit(state: CoursePlayerState, unit: number): void {
  state.currentPage.set(Math.floor(unit / UNITS_PER_PAGE));
  state.activeUnit.set(unit);
  markPlayed(state, unit);
  if (isInFrame()) postToPlayerPopup({ CloseButtonShown: false });
}

/** A unit button of the popup. The page stays. */
export function openUnit(state: CoursePlayerState, unit: number): void {
  markPlayed(state, unit);
  state.activeUnit.set(unit);
}

/**
 * The index of the last unit.
 * Legacy behavior: for a course without units it is the largest number there is, so its first unit is not the last
 * one (frontend/apps/crates/entry/asset/play/src/course/player_popup/action.rs:26, PB-Q-asset-play-31).
 */
export function lastUnit(course: CourseResponse): number {
  return (course.courseData.units.length - 1) >>> 0;
}

export function previousUnit(state: CoursePlayerState): void {
  const unit = state.activeUnit.get() ?? 0;
  const page = state.currentPage.get() ?? 0;
  if (unit === 0) return;
  openUnit(state, unit - 1);
  if (unit % UNITS_PER_PAGE === 0 && page > 0) state.currentPage.set(page - 1);
}

export function nextUnit(state: CoursePlayerState, course: CourseResponse): void {
  const unit = state.activeUnit.get() ?? 0;
  const page = state.currentPage.get() ?? 0;
  if (unit >= lastUnit(course)) return;
  const pages = Math.ceil(course.courseData.units.length / UNITS_PER_PAGE);
  openUnit(state, unit + 1);
  if ((unit + 1) % UNITS_PER_PAGE === 0 && page < pages - 1) state.currentPage.set(page + 1);
}

export function closeUnit(state: CoursePlayerState): void {
  if (isInFrame()) postToPlayerPopup({ CloseButtonShown: true });
  state.activeUnit.set(null);
  state.currentPage.set(null);
}

export function unitAt(course: CourseResponse, unit: number): CourseUnit {
  return index(course.courseData.units, unit);
}

/**
 * The description as the popup shows it, and whether it is cut.
 * Legacy behavior: the length is counted in bytes, so a Hebrew text is cut after about 50 letters, and a letter that
 * lies across the limit crashes (frontend/apps/crates/entry/asset/play/src/course/player_popup/dom.rs:47-51,
 * PB-Q-asset-play-08). A text of exactly the limit counts as cut.
 */
export function shortDescription(text: string): { readonly text: string; readonly isCut: boolean } {
  const bytes = new TextEncoder().encode(text);
  if (bytes.length < MAX_DESCRIPTION_BYTES) return { text, isCut: false };
  const next = bytes[MAX_DESCRIPTION_BYTES];
  // A byte 10xxxxxx continues a letter.
  if (next !== undefined && (next & 0xc0) === 0x80) return panic(`byte index ${MAX_DESCRIPTION_BYTES} is not a char boundary`);
  return { text: new TextDecoder().decode(bytes.subarray(0, MAX_DESCRIPTION_BYTES)), isCut: true };
}

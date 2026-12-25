// The course player: the course's page, with a unit of it over the whole page
// (frontend/apps/crates/entry/asset/play/src/course/{dom.rs,player_main/dom.rs:39-56}).
//
// Consumers: pages/asset/play/router. Cases: course-player.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { CourseId, CoursePlayerOptions, CourseUnitId } from "../../../../contract/index";
import { emitted, routedMemo } from "../../../../lib/routed";
import { MainEmpty } from "../../../../ui/main-empty/main-empty";
import { CourseLanding } from "./course-landing";
import { createCoursePlayerState, loadData } from "./state";
import { UnitPopup } from "./unit-popup";

const STR_LOAD_FAILED = "We couldn’t open this course. Please check your connection and the link, and try again.";

export interface CoursePlayerProps {
  /** Every prop is read once: the router makes a new player for another URL. */
  courseId: CourseId;
  /** The unit to open at once; null for none. */
  unitId: CourseUnitId | null;
  options: CoursePlayerOptions;
}

export function CoursePlayer(props: CoursePlayerProps): JSX.Element {
  const state = createCoursePlayerState(props.courseId, props.unitId, props.options);
  loadData(state);
  // Every unit gets a popup of its own.
  const open = routedMemo(() => {
    const unit = state.activeUnit.signal();
    const course = state.course.signal();
    return unit === null || course === null ? undefined : { course, unit };
  });
  return (
    <div>
      <Show when={state.loadFailed.signal()}>
        <MainEmpty message={STR_LOAD_FAILED} />
      </Show>
      <Show when={state.course.signal()} keyed>
        {(course) => <CourseLanding state={state} course={course} />}
      </Show>
      <Show when={emitted(open)} keyed>
        {({ course, unit }) => <UnitPopup state={state} course={course} unit={unit} />}
      </Show>
    </div>
  );
}

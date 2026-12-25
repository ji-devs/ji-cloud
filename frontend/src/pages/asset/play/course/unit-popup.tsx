// One unit of a course over the whole page, with the buttons to the other units
// (frontend/apps/crates/entry/asset/play/src/course/player_popup/dom.rs).
//
// Consumers: course-player, which makes a new one for every unit. Cases: course-player.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { CourseResponse, CourseUnit } from "../../../../contract/index";
import { unwrapJi } from "../../../../lib/crash";
import { onCapture, onWindowCapture } from "../../../../lib/listen";
import { createMutable } from "../../../../lib/mutable";
import { emitted, routedMemo } from "../../../../lib/routed";
import { ButtonEmpty } from "../../../../ui/button-empty/button-empty";
import { FaButton } from "../../../../ui/fa-button/fa-button";
import { UnitValueView } from "../../../../ui/unit-value-view/unit-value-view";
import { closeUnit, lastUnit, nextUnit, openUnit, previousUnit, shortDescription, unitAt, UNITS_PER_PAGE, type CoursePlayerState } from "./state";
import styles from "./unit-popup.module.css";

const STR_READ_MORE = "Read more";
const STR_CLOSE = "Close";

export interface UnitPopupProps {
  /** Every prop is read once. */
  state: CoursePlayerState;
  course: CourseResponse;
  /** The index of the unit. */
  unit: number;
}

export function UnitPopup(props: UnitPopupProps): JSX.Element {
  const { state, course, unit: at } = props;
  const shown = routedMemo<CourseUnit>(() => unitAt(course, at));
  const text = routedMemo(() => {
    const unit = unitAt(course, at);
    return { name: unit.displayName, fullDescription: unit.description, description: shortDescription(unit.description) };
  });
  // Legacy behavior: Play of a course without units crashes, and the window then has nothing but its X
  // (frontend/apps/crates/entry/asset/play/src/course/actions.rs:52, PB-Q-asset-play-31).
  const hasUnits = course.courseData.units.length > 0;
  const infoShown = createMutable(false);
  const isFullScreen = createMutable(false);
  onWindowCapture("fullscreenchange", () => isFullScreen.set(document.fullscreenElement !== null));
  const toggleFullScreen = (): void => {
    if (isFullScreen.get()) void document.exitFullscreen();
    else void document.body.requestFullscreen();
  };
  return (
    <dialog class={styles["dialog"]} open data-slot="dialog">
      <main class={styles["main"]}>
        <Show when={emitted(shown)} keyed>
          {(unit) => (
            <div class={styles["unitPlay"]}>
              {/* The inner element has the same class name, so the margin and the frame apply twice. */}
              <UnitValueView value={unit} isStudent={state.options.is_student} class={styles["unitPlay"]} />
            </div>
          )}
        </Show>
        <div class={styles["middleSection"]}>
          <Show when={emitted(text)} keyed>
            {({ name, description }) => (
              <>
                <h1 class={styles["name"]}>{name}</h1>
                <p class={styles["text"]}>
                  <Description text={description.text} />
                  <ButtonEmpty host={{ class: styles["readMore"], ref: onCapture("click", () => infoShown.set(true)) }}>
                    {description.isCut ? `  ${STR_READ_MORE}` : " "}
                  </ButtonEmpty>
                </p>
              </>
            )}
          </Show>
          <Show when={infoShown.signal()}>
            <UnitInfo text={emitted(text)} onClose={() => infoShown.set(false)} />
          </Show>
          <Show when={hasUnits}>
            <FaButton
              icon={isFullScreen.signal() ? "fa-light fa-arrows-minimize" : "fa-light fa-arrows-maximize"}
              host={{ class: [styles["faButton"], styles["fullscreenButton"]], ref: onCapture("click", toggleFullScreen) }}
            />
          </Show>
        </div>
        <Show when={hasUnits}>
          <div class={styles["bottomBar"]}>
            <FaButton
              icon="fa-light fa-chevron-left"
              host={{ class: [styles["faButton"], styles["back"]], hidden: at === 0, ref: onCapture("click", () => previousUnit(state)) }}
            />
            <UnitButtons state={state} course={course} />
            <FaButton
              icon="fa-light fa-chevron-right"
              host={{ class: [styles["faButton"], styles["forward"]], hidden: at >= lastUnit(course), ref: onCapture("click", () => nextUnit(state, course)) }}
            />
          </div>
        </Show>
        <FaButton icon="fa-light fa-xmark" host={{ class: [styles["faButton"], styles["close"]], ref: onCapture("click", () => closeUnit(state)) }} />
      </main>
    </dialog>
  );
}

/** Apart from the paragraph it stands in, because the HTML parser puts no block in one. */
function Description(props: { text: string }): JSX.Element {
  return <div class={styles["description"]}>{props.text}</div>;
}

function UnitButtons(props: { state: CoursePlayerState; course: CourseResponse }): JSX.Element {
  const { state, course } = props;
  // The buttons of one page, made with the popup.
  const first = (state.currentPage.get() ?? 0) * UNITS_PER_PAGE;
  const units = course.courseData.units.slice(first, first + UNITS_PER_PAGE).map((_unit, at) => first + at);
  return (
    <div class={styles["unitButtons"]}>
      <For each={units}>
        {(unit) => (
          <button
            class={styles["unitButton"]}
            data-testid="player.unitButton"
            data-active={state.activeUnit.signal() === unit ? "" : undefined}
            data-done={state.playedUnits.signal().has(unit) ? "" : undefined}
            ref={onCapture("click", () => openUnit(state, unit))}
          >
            {unit + 1}
          </button>
        )}
      </For>
    </div>
  );
}

interface UnitText {
  readonly name: string;
  readonly fullDescription: string;
  readonly description: { readonly isCut: boolean };
}

// Legacy behavior: the old element name was not defined, so this is an inline element that only the class styles
// (frontend/apps/crates/entry/asset/play/src/course/player_popup/dom.rs:229-253, PB-AUD-007, PB-Q-asset-play-30).
function UnitInfo(props: { text: UnitText | undefined; onClose: () => void }): JSX.Element {
  // Legacy behavior: the button to this popup is there also for a description that is not cut, and then the popup has
  // no texts, which crashes (frontend/apps/crates/entry/asset/play/src/course/player_popup/dom.rs:68-82,239,243,
  // PB-Q-asset-play-09). Once for both: the crash of the name held back the task of the description.
  const text = routedMemo<UnitText>(() => unwrapJi(props.text?.description.isCut === true ? props.text : undefined));
  return (
    <span class={styles["popupInfo"]} data-testid="player.unitInfo">
      <FaButton icon="fa-light fa-xmark" host={{ class: styles["faButton"], ref: onCapture("click", () => props.onClose()) }} />
      <div class={styles["popupName"]}>{emitted(text)?.name}</div>
      <div class={styles["popupDescription"]}>{emitted(text)?.fullDescription}</div>
      <ButtonEmpty host={{ class: styles["popupClose"], ref: onCapture("click", () => props.onClose()) }}>{STR_CLOSE}</ButtonEmpty>
    </span>
  );
}

// The menu of a course's sidebar row (frontend/apps/crates/entry/asset/edit/src/edit/sidebar/course/menu/{dom,state}.rs).
// Consumer: ../spot/sidebar-spot.tsx. Cases: asset-spots.test.ts.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { CourseUnit, LiteModule } from "../../../../../../contract/index";
import { onCapture } from "../../../../../../lib/listen";
import { MenuKebab, type MenuKebabHandle } from "../../../../../../ui/menu-kebab/menu-kebab";
import { MenuLine } from "../../../../../../ui/menu-line/menu-line";
import { pushRoute, setRouteCourse } from "../../actions";
import { deleteSpot, moveIndex } from "../spot/actions";
import { editUnit } from "../spot/course-actions";
import { canMoveUp, hasItemAfter, type SpotState } from "../spot/state";
import { duplicateUnit } from "./actions";

export interface CourseMenuProps {
  /** Read once. */
  readonly state: SpotState;
}

export function CourseMenu(props: CourseMenuProps): JSX.Element {
  const { state } = props;
  const { item } = state.spot;
  const { editor, collapsed } = state.sidebar;
  let kebab: MenuKebabHandle | undefined;
  const closeMenu = (): void => kebab?.setVisible(false);
  const editCover = (cover: LiteModule): void => {
    closeMenu();
    setRouteCourse(editor, { Cover: cover.id });
    collapsed.set(true);
    pushRoute({ Course: [editor.courseId, { Cover: cover.id }] });
  };
  const move = (target: "Up" | "Down"): void => {
    closeMenu();
    moveIndex(state, target);
  };
  const unitLines = (unit: CourseUnit): JSX.Element => (
    <>
      <MenuLine
        icon="edit"
        host={{
          ref: onCapture("click", () => {
            closeMenu();
            editUnit(state);
          }),
        }}
      />
      <Show when={canMoveUp(state)}>
        <MenuLine icon="move-up" host={{ ref: onCapture("click", () => move("Up")) }} />
      </Show>
      <Show when={hasItemAfter(state)}>
        <MenuLine icon="move-down" host={{ ref: onCapture("click", () => move("Down")) }} />
      </Show>
      <MenuLine
        icon="duplicate"
        host={{
          ref: onCapture("click", () => {
            closeMenu();
            duplicateUnit(state.sidebar, unit);
          }),
        }}
      />
      <MenuLine
        icon="delete"
        host={{
          ref: onCapture("click", () => {
            state.confirmDelete.setNeq(true);
            closeMenu();
          }),
        }}
      />
    </>
  );
  // An empty row holds nothing, so there is nothing to ask.
  const removeRow = (): void => {
    closeMenu();
    deleteSpot(state);
  };
  const lines = (): JSX.Element => {
    if (item === null) return <MenuLine icon="delete" host={{ ref: onCapture("click", removeRow) }} />;
    if ("cover" in item) {
      const { cover } = item;
      return <MenuLine icon="edit" host={{ ref: onCapture("click", () => editCover(cover)) }} />;
    }
    return "unit" in item ? unitLines(item.unit) : null;
  };
  return (
    <MenuKebab handle={(api) => { kebab = api; }} host={{ "data-slot": "menu", onClick: (event) => event.stopPropagation() }}>
      {/* Legacy behavior: a plain inline element is around the lines, without the width, the spacing and the "Advanced"
          section of a JIG's menu (entry/asset/edit/src/edit/sidebar/course/menu/dom.rs:25, PB-AUD-002). */}
      <span>{lines()}</span>
    </MenuKebab>
  );
}

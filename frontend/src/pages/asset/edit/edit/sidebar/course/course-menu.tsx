// The menu of a course's sidebar row (frontend/apps/crates/entry/asset/edit/src/edit/sidebar/course/menu/{dom,state}.rs).
// Consumer: ../spot/sidebar-spot.tsx. Cases: asset-spots.test.ts.
import type { JSX } from "@solidjs/web";
import type { CourseUnit, LiteModule } from "../../../../../../contract/index";
import { onCapture } from "../../../../../../lib/listen";
import { MenuKebab, type MenuKebabHandle } from "../../../../../../ui/menu-kebab/menu-kebab";
import { MenuLine } from "../../../../../../ui/menu-line/menu-line";
import { pushRoute, setRouteCourse } from "../../actions";
import { moveIndex } from "../spot/actions";
import { editUnit } from "../spot/course-actions";
import type { SpotState } from "../spot/state";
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
    // The menu stays open.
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
      {/* Legacy behavior: this line leaves the menu open (entry/asset/edit/src/edit/sidebar/course/menu/dom.rs:97-106,
          PB-Q-asset-edit-18). */}
      <MenuLine icon="edit" host={{ ref: onCapture("click", () => editUnit(state)) }} />
      {/* Legacy behavior: both lines are there at the ends of the list too, and do nothing (menu/dom.rs:54-60,
          PB-Q-asset-edit-41). */}
      <MenuLine icon="move-up" host={{ ref: onCapture("click", () => move("Up")) }} />
      <MenuLine icon="move-down" host={{ ref: onCapture("click", () => move("Down")) }} />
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
  const lines = (): JSX.Element => {
    // Legacy behavior: the menu of an empty row is empty, so the row stays until the page is loaded again
    // (entry/asset/edit/src/edit/sidebar/course/menu/dom.rs:66-68, PB-Q-asset-edit-17).
    if (item === null) return null;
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

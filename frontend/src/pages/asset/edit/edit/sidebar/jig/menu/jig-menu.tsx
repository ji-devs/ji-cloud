// The menu of a sidebar spot (frontend/apps/crates/entry/asset/edit/src/edit/sidebar/jig/menu/{dom,state}.rs).
// Consumer: ../../spot/sidebar-spot.tsx. Cases: spot.test.ts (which lines).
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { LiteModule } from "../../../../../../../contract/index";
import { onCapture } from "../../../../../../../lib/listen";
import { moduleKindAsStr } from "../../../../../../../lib/module-kind";
import { createMutable } from "../../../../../../../lib/mutable";
import { isModuleVisible } from "../../../../../../../lib/visibility";
import { MenuKebab, type MenuKebabHandle } from "../../../../../../../ui/menu-kebab/menu-kebab";
import { MenuLine } from "../../../../../../../ui/menu-line/menu-line";
import { edit, moveIndex } from "../../spot/actions";
import { EditSidebarModuleMenu } from "../../spot/edit-sidebar-module-menu";
import type { SpotState } from "../../spot/state";
import { duplicateModule, useModuleAs } from "../actions";
import { copyModule, pasteModule } from "../copy-paste-module";
import { duplicateAsKinds, menuLines, type SpotMenuLine } from "./menu-items";

const STR_COPY = "Copy to another Jig";
const STR_PASTE = "Paste from another JIG";
const STR_DUPLICATE_AS = "Duplicate content as:";
const STR_BULLET = "• ";

export interface JigMenuProps {
  /** Read once. */
  readonly state: SpotState;
}

export function JigMenu(props: JigMenuProps): JSX.Element {
  const { state } = props;
  const { sidebar, spot, index } = state;
  const dupAsActive = createMutable(false);
  let kebab: MenuKebabHandle | undefined;
  const closeMenu = (): void => {
    kebab?.setVisible(false);
    dupAsActive.set(false);
  };
  const duplicate = (): void => {
    if (spot.module !== null) duplicateModule(sidebar, spot.module.id);
  };
  const onLine: Readonly<Record<SpotMenuLine, () => void>> = {
    // This one leaves the menu open.
    edit: () => edit(state),
    "move-up": () => {
      closeMenu();
      moveIndex(state, "Up");
    },
    "move-down": () => {
      closeMenu();
      moveIndex(state, "Down");
    },
    duplicate: () => {
      closeMenu();
      duplicate();
    },
    delete: () => {
      state.confirmDelete.setNeq(true);
      closeMenu();
    },
  };
  const moduleAdvanced = (module: LiteModule): JSX.Element => (
    <>
      <Show when={isModuleVisible(module.kind)}>
        <MenuLine
          icon="copy"
          customLabel={STR_COPY}
          host={{
            "data-slot": "advanced",
            ref: onCapture("click", () => {
              closeMenu();
              copyModule(sidebar, module.id);
            }),
          }}
        />
      </Show>
      <span data-slot="advanced">
        <Show when={duplicateAsKinds(module.kind).length > 0}>
          <MenuLine
            icon="reuse"
            customLabel={STR_DUPLICATE_AS}
            active={dupAsActive.signal()}
            host={{ ref: onCapture("click", () => { dupAsActive.update((active) => !active); }) }}
          />
          <For each={duplicateAsKinds(module.kind)}>
            {(kind) => (
              <MenuLine
                customLabel={STR_BULLET + moduleKindAsStr(kind)}
                host={{
                  style: { display: dupAsActive.signal() ? undefined : "none" },
                  ref: onCapture("click", () => {
                    useModuleAs(sidebar, kind, module.id);
                    closeMenu();
                  }),
                }}
              />
            )}
          </For>
        </Show>
      </span>
    </>
  );
  return (
    <MenuKebab
      handle={(api) => { kebab = api; }}
      host={{ "data-slot": "menu", onClick: (event) => event.stopPropagation() }}
    >
      <EditSidebarModuleMenu
        lines={
          <For each={menuLines(state)}>
            {(line) => <MenuLine icon={line} host={{ "data-slot": "lines", ref: onCapture("click", () => onLine[line]()) }} />}
          </For>
        }
        advanced={
          <Show
            when={index > 0}
            fallback={
              <MenuLine
                icon="copy"
                customLabel={STR_PASTE}
                host={{
                  "data-slot": "advanced",
                  ref: onCapture("click", () => {
                    closeMenu();
                    pasteModule(sidebar);
                  }),
                }}
              />
            }
          >
            <Show when={spot.module} keyed>
              {moduleAdvanced}
            </Show>
          </Show>
        }
      />
    </MenuKebab>
  );
}

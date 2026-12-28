// Makes the sections of the Drag & Drop editor from a module's data.
//
// Owns: init_from_raw of entry/module/drag-drop/edit/src/base/actions.rs. It is apart from actions.ts because it reaches the
// views, and the state needs the actions.
// Consumers: ../state.ts. Cases: ../state.test.ts.
import { createComponent } from "@solidjs/web";
import { createFooter } from "../../../../groups/design/edit/kind/base/footer/state";
import { createHeader } from "../../../../groups/design/edit/kind/base/header/state";
import { createOverlay } from "../../../../groups/design/edit/kind/base/overlay/state";
import { SidebarBoard } from "../../../../groups/design/edit/kind/base/sidebar/sidebar-board";
import type { BaseInit, BaseInitFromRawArgs } from "../../../../shell/edit/entry/strategy";
import { Backgrounds } from "../../../../systems/backgrounds/backgrounds";
import type { RawData, Step } from "../../body";
import { settings as debugSettings } from "../debug";
import { Main } from "./main/main";
import { createMain } from "./main/state";
import { createSidebar, type Sidebar } from "./sidebar/state";
import { Step1 } from "./sidebar/step-1/step-1";
import { Step2 } from "./sidebar/step-2/step-2";
import { Step3 } from "./sidebar/step-3/step-3";
import { Step4 } from "./sidebar/step-4/step-4";
import { createBase, type Base } from "./state";

const STEPS = { One: Step1, Two: Step2, Three: Step3, Four: Step4 };

export function initFromRaw(args: BaseInitFromRawArgs<RawData, Step>): BaseInit<Step, Base> {
  const base = createBase(args);
  const sidebar = createSidebar(base);
  const main = createMain(base, sidebar);
  return {
    forceStep: args.source === "ForceRaw" ? debugSettings().step : undefined,
    base,
    main: {
      render: () => createComponent(Main, { state: main }),
      renderBg: () => createComponent(Backgrounds, { state: base.backgrounds }),
    },
    sidebar: {
      render: () => createComponent(SidebarBoard<Sidebar>, { state: sidebar, steps: STEPS }),
      tabKind: () => sidebar.tabKind.signal(),
    },
    header: createHeader(),
    footer: createFooter(),
    overlay: createOverlay(),
  };
}

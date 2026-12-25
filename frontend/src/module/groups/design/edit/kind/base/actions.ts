// The sections a kind gives the editor shell, for the design kinds whose stage and sidebar need only the base.
//
// Owns: init_from_raw of entry/module/{cover,embed,poster,resource-cover,video}/edit/src/base/actions.rs, and
// base/main/state.rs of those kinds and of Find the Answer, which holds nothing but the base.
// Consumers: module/kinds/<kind>/edit/state.ts. Cases: actions.test.tsx.
import type { Component } from "solid-js";
import { createComponent } from "@solidjs/web";
import type { BaseExt, BaseInit, BaseInitFromRawArgs } from "../../../../../shell/edit/entry/strategy";
import { createFooter } from "./footer/state";
import { createHeader } from "./header/state";
import { createOverlay } from "./overlay/state";
import { createSidebarState, type SidebarState } from "./sidebar/state";

export interface DesignEditKind<RawData, Step, Base extends BaseExt<Step>> {
  /** crate::debug::settings().step, read for every new base. */
  readonly debugStep: () => Step | undefined;
  /** Base::new. */
  readonly createBase: (args: BaseInitFromRawArgs<RawData, Step>) => Base;
  readonly Main: Component<{ readonly base: Base }>;
  /** render_bg. */
  readonly MainBackground: Component<{ readonly base: Base }>;
  readonly Sidebar: Component<{ readonly state: SidebarState<Base> }>;
}

/** init_from_raw. */
export function initFromRaw<RawData, Step, Base extends BaseExt<Step>>(
  kind: DesignEditKind<RawData, Step, Base>,
  args: BaseInitFromRawArgs<RawData, Step>,
): BaseInit<Step, Base> {
  const forceStep = args.source === "ForceRaw" ? kind.debugStep() : undefined;
  const base = kind.createBase(args);
  const sidebar = createSidebarState(base);
  return {
    forceStep,
    base,
    main: {
      render: () => createComponent(kind.Main, { base }),
      renderBg: () => createComponent(kind.MainBackground, { base }),
    },
    sidebar: {
      render: () => createComponent(kind.Sidebar, { state: sidebar }),
      tabKind: () => sidebar.tabKind.signal(),
    },
    header: createHeader(),
    footer: createFooter(),
    overlay: createOverlay(),
  };
}

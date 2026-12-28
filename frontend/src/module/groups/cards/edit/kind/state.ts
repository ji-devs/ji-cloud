// What is the same in the entries of the four card kinds: the strategy the editor shell runs, made of the kind's own
// parts.
//
// Owns: init_from_raw of entry/module/{memory,matching,flashcards,card-quiz}/edit/src/state.rs, which differ only in the
// types and the settings, and the header and footer of the group, which render nothing.
// Consumers: module/kinds/<card kind>/edit/state.ts.
// Cases: module/kinds/memory/edit/state.test.tsx.
import type { Component } from "solid-js";
import { createComponent } from "@solidjs/web";
import type { CardsMode, CardsStep } from "../../../../../contract/index";
import type { BodyExt } from "../../../../../lib/module-body/body";
import type { BaseInit, BaseInitFromRawArgs, CardsPrint, DomRenderable, ModuleEditStrategy } from "../../../../shell/edit/entry/strategy";
import { SingleBackground } from "../../../../systems/backgrounds/backgrounds";
import type { DebugSettings } from "../debug";
import { Main } from "../main/main";
import { Overlay } from "../overlay/overlay";
import { Sidebar } from "../sidebar/sidebar";
import { createSidebarState } from "../sidebar/state";
import { createCardsBase, type CardsBase, type CardsRawData } from "../state";

export interface CardsEditKind<RawData extends CardsRawData, Extra> {
  readonly body: BodyExt<RawData, CardsMode, CardsStep>;
  /** How the kind's cards are printed. */
  readonly printLayout: CardsPrint<RawData>["layout"];
  /** Whether the kind has the Feedback tab. */
  readonly hasFeedback: boolean;
  /** Whether the kind's plays are scored (Card Quiz and Matching). */
  readonly scored: boolean;
  /** What the debug fixture forces, read for every new base. */
  readonly debug: () => { readonly base: DebugSettings; readonly step: CardsStep | undefined };
  /** The kind's settings, from the raw data. */
  readonly createExtra: (raw: RawData) => Extra;
  /** The settings step: its main area and the Play Settings tab. */
  readonly MainSettings: Component<{ base: CardsBase<RawData, Extra> }>;
  readonly SidebarSettings: Component<{ base: CardsBase<RawData, Extra> }>;
}

const RENDERS_NOTHING: DomRenderable = { render: () => null };

export function createCardsStrategy<RawData extends CardsRawData, Extra>(
  kind: CardsEditKind<RawData, Extra>,
): ModuleEditStrategy<RawData, CardsMode, CardsStep, CardsBase<RawData, Extra>> {
  return {
    body: kind.body,
    prints: { layout: kind.printLayout, pairs: (raw) => raw.content?.base.pairs ?? [] },
    // shared/rust/src/domain/module/body/_groups/cards.rs:44
    rawFields: { leftOut: { question_ids: "empty list" } },
    initFromRaw: (args) => initFromRaw(kind, args),
  };
}

/** init_from_raw. */
export function initFromRaw<RawData extends CardsRawData, Extra>(
  kind: CardsEditKind<RawData, Extra>,
  args: BaseInitFromRawArgs<RawData, CardsStep>,
): BaseInit<CardsStep, CardsBase<RawData, Extra>> {
  const debug = kind.debug();
  const base = createCardsBase(args, { asBody: kind.body.asBody, extra: kind.createExtra(args.raw), debug: debug.base });
  const { MainSettings, SidebarSettings, hasFeedback, scored } = kind;
  const sidebar = createSidebarState({ base, SidebarSettings, hasFeedback, scored });
  return {
    forceStep: args.source === "ForceRaw" ? debug.step : undefined,
    base,
    main: {
      render: () => createComponent(Main<RawData, Extra>, { base, MainSettings }),
      renderBg: () =>
        createComponent(SingleBackground, {
          get background() {
            return base.background.signal();
          },
          get themeId() {
            return base.themeId.signal();
          },
        }),
    },
    sidebar: {
      render: () => createComponent(Sidebar<RawData, Extra>, { state: sidebar }),
      tabKind: () => sidebar.tabKind.signal(),
    },
    header: RENDERS_NOTHING,
    footer: RENDERS_NOTHING,
    overlay: { render: () => createComponent(Overlay<RawData, Extra>, { base }) },
  };
}

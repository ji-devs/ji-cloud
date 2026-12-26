// The content step of the card editors: its tabs, the word list or image search behind them, and what Continue does.
//
// Owns: components/src/module/_groups/cards/edit/sidebar/step_1/state.rs.
// Consumers: ./step-1.tsx, ../sidebar.tsx.
// Cases: ../sidebar.test.tsx.
import { createMutable, type Mutable } from "../../../../../../lib/mutable";
import { MAX_LIST_WORDS, MIN_LIST_WORDS } from "../../../../../../lib/module-body/cards";
import { limitText } from "../../../../../../lib/text";
import { createDualListState, type DualListState } from "../../../../../../ui/lists/dual/state";
import { createSingleListState, type SingleListState } from "../../../../../../ui/lists/single/state";
import type { MenuTabKind } from "../../../../../../ui/tabs/state";
import { createImageSearch, type ImageSearchState } from "../../../../../systems/image-search/state";
import { replaceDualList, replaceSingleList } from "../../actions";
import { DUAL_LIST_CHAR_LIMIT, getDualListInitWord, getSingleListInitWord, SINGLE_LIST_CHAR_LIMIT } from "../../config";
import type { CardsBase, CardsRawData } from "../../state";
import { dualListHeader } from "../../strings";
import { takeKeptTab } from "../../../../../shell/edit/kept-tab";
import type { SidebarState } from "../state";

export type Step1Tab =
  | { readonly kind: "text"; readonly list: SingleListState }
  | { readonly kind: "dual-list"; readonly list: DualListState }
  | { readonly kind: "image"; readonly search: ImageSearchState }
  | { readonly kind: "audio" };

export interface Step1State<RawData extends CardsRawData, Extra> {
  readonly base: CardsBase<RawData, Extra>;
  readonly tabs: readonly Step1Tab[];
  readonly tabKind: Mutable<MenuTabKind | undefined>;
  /** The question before the list is deleted is open. */
  readonly confirmClear: Mutable<boolean>;
}

/** Step1::new: opens the first tab unless one is open. */
export function createStep1<RawData extends CardsRawData, Extra>(sidebar: SidebarState<RawData, Extra>): Step1State<RawData, Extra> {
  const { base, tabKind } = sidebar;
  const tabs = contentTabs(sidebar);
  if (tabKind.get() === undefined) tabKind.set(takeKeptTab([...tabs.map(({ kind }) => kind), "audio"]) ?? tabs[0]?.kind);
  return { base, tabs: [...tabs, { kind: "audio" }], tabKind, confirmClear: createMutable(false) };
}

function contentTabs<RawData extends CardsRawData, Extra>(sidebar: SidebarState<RawData, Extra>): Step1Tab[] {
  switch (sidebar.base.mode) {
    case "WordsAndImages":
      return [singleListTab(sidebar), imageTab()];
    case "Images":
      return [imageTab()];
    case "Duplicate":
    case "Lettering":
      return [singleListTab(sidebar)];
    default:
      return [dualListTab(sidebar)];
  }
}

function imageTab(): Step1Tab {
  // The images are dragged onto the cards; a click on one does nothing.
  return { kind: "image", search: createImageSearch({ kind: "Sticker", keepAlive: true }, {}) };
}

function singleListTab<RawData extends CardsRawData, Extra>({ base, tabKind }: SidebarState<RawData, Extra>): Step1Tab {
  const list = createSingleListState(
    { maxRows: MAX_LIST_WORDS, minValid: MIN_LIST_WORDS, charLimit: SINGLE_LIST_CHAR_LIMIT },
    {
      constrain: (text) => limitText(SINGLE_LIST_CHAR_LIMIT, text),
      setTooltipError: (error) => base.listError.set(error),
      replaceList: (words) => {
        replaceSingleList(base, words);
        // The words are there; the images come next.
        if (base.mode === "WordsAndImages") tabKind.setNeq("image");
      },
      getPlaceholder: getSingleListInitWord,
    },
  );
  return { kind: "text", list };
}

function dualListTab<RawData extends CardsRawData, Extra>({ base }: SidebarState<RawData, Extra>): Step1Tab {
  const list = createDualListState(
    {
      maxRows: MAX_LIST_WORDS,
      cellRows: base.mode === "Riddles" ? 2 : 1,
      minValid: MIN_LIST_WORDS,
      charLimit: DUAL_LIST_CHAR_LIMIT,
      hasSentences: base.mode === "Riddles",
    },
    {
      constrain: (text) => limitText(DUAL_LIST_CHAR_LIMIT, text),
      setTooltipError: (error) => base.listError.set(error),
      replaceList: (words) => replaceDualList(base, words),
      getPlaceholder: (row, column) => getDualListInitWord(base.mode, row, column),
      getHeader: (side) => dualListHeader(side, base.mode),
    },
  );
  return { kind: "dual-list", list };
}

/** next_kind: the tab Continue opens; undefined on the last one. */
export function nextKind<RawData extends CardsRawData, Extra>(state: Step1State<RawData, Extra>): MenuTabKind | undefined {
  switch (state.tabKind.get()) {
    case "text":
    case "dual-list":
      return state.base.mode === "WordsAndImages" ? "image" : "audio";
    case "image":
      return "audio";
    default:
      return undefined;
  }
}

/** Whether Continue is on: with words only, an unfinished Words & Images list already leads to its images. */
export function canContinue(mode: CardsBase<CardsRawData, unknown>["mode"], isEmpty: boolean, isValid: boolean, tabKind: MenuTabKind | undefined): boolean {
  const isListTab = tabKind === "text" || tabKind === "dual-list";
  return isListTab && mode === "WordsAndImages" ? !isEmpty : isValid;
}

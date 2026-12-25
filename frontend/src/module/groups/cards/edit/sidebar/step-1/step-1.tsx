// The content step's sidebar: a word list or "Create new list", the image search, and the audio of the selected cards.
//
// Owns: components/src/module/_groups/cards/edit/sidebar/step_1/dom.rs.
// Consumers: ../sidebar.tsx.
// Cases: ../sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { emitted, routedEffect, routedMemo } from "../../../../../../lib/routed";
import { ButtonRect } from "../../../../../../ui/button-rect/button-rect";
import { ConfirmDeleteList } from "../../../../../../ui/lists/confirm-delete-list";
import { DualList } from "../../../../../../ui/lists/dual/dual-list";
import { SingleList } from "../../../../../../ui/lists/single/single-list";
import { onCapture } from "../../../../../../lib/listen";
import { MenuTabs } from "../../../../../../ui/menu-tabs/menu-tabs";
import { createMenuTab } from "../../../../../../ui/tabs/state";
import { Tab } from "../../../../../../ui/tabs/tab";
import { ModuleSidebarBody } from "../../../../../shell/edit/components/module-sidebar-body";
import { SidebarEmpty } from "../../../../../shell/edit/components/sidebar-empty";
import { ImageSearch } from "../../../../../systems/image-search/image-search";
import { dropImageSearch } from "../../../../../systems/image-search/state";
import { clearAll } from "../../actions";
import { emptyCards, isEmptySignal, isValidSignal, setContinueNext, type CardsBase, type CardsRawData } from "../../state";
import { STR_CREATE_NEW_LIST } from "../../strings";
import { MIN_LIST_WORDS } from "../../../../../../lib/module-body/cards";
import styles from "./step-1.module.css";
import { AudioTab } from "./audio-tab";
import { canContinue, nextKind, type Step1State, type Step1Tab } from "./state";

const STR_ONE_EMPTY = "1 card is still empty. Fill it in or delete its pair to continue.";
const STR_EMPTY = "cards are still empty. Fill them in or delete their pairs to continue.";
const STR_TOO_FEW = "Add at least 2 pairs to continue.";
const STR_NONEMPTY_LIST_LABEL = "Edit your words on the cards";

export interface Step1Props<RawData extends CardsRawData, Extra> {
  /** Read once. */
  state: Step1State<RawData, Extra>;
}

export function Step1<RawData extends CardsRawData, Extra>(props: Step1Props<RawData, Extra>): JSX.Element {
  const { state } = props;
  const { base, tabs, tabKind } = state;

  setContinueNext(
    base,
    () => {
      const kind = nextKind(state);
      if (kind === undefined) return false;
      tabKind.setNeq(kind);
      return true;
    },
    () => {
      for (const tab of tabs) if (tab.kind === "image") dropImageSearch(tab.search);
    },
  );
  const isEmpty = routedMemo(() => isEmptySignal(base));
  const isValid = routedMemo(() => isValidSignal(base));
  routedEffect(
    () => canContinue(base.mode, isEmpty(), isValid(), tabKind.signal()),
    (value) => base.canContinue.setNeq(value),
  );

  const view = (isEmpty: boolean): JSX.Element => (
    <MenuTabs
      tabs={
        <For each={tabs}>
          {(tab, at) => (
            <Tab
              state={createMenuTab({
                kind: tab.kind,
                sizeable: false,
                // Without cards there is nothing to put images or audio on.
                enabled: at() === 0 || !isEmpty,
                active: () => tabKind.signal() === tab.kind,
                onClick: () => tabKind.setNeq(tab.kind),
              })}
              host={{ "data-slot": "tabs" }}
            />
          )}
        </For>
      }
      body={
        <ModuleSidebarBody>
          {/* Above the tab, where it is seen without scrolling. A list that is not made yet says itself what to do. */}
          <Show when={(!isEmpty || tabs[0]?.kind === "image") && !base.canContinue.signal()}>
            <Unfinished base={base} />
          </Show>
          <Show when={tabs.find((tab) => tab.kind === tabKind.signal())} keyed>
            {(tab) => <TabBody state={state} tab={tab} isEmpty={isEmpty} />}
          </Show>
        </ModuleSidebarBody>
      }
    />
  );

  return (
    <>
      <Show when={emitted(isEmpty) === true}>{view(true)}</Show>
      <Show when={emitted(isEmpty) === false}>{view(false)}</Show>
    </>
  );
}

/** Why Continue is off. */
function Unfinished<RawData extends CardsRawData, Extra>(props: { readonly base: CardsBase<RawData, Extra> }): JSX.Element {
  const count = (): number => emptyCards(props.base.pairs.signal(), "signal");
  const text = (): string | undefined => {
    if (count() > 0) return count() === 1 ? STR_ONE_EMPTY : `${count()} ${STR_EMPTY}`;
    return props.base.pairs.signal().length < MIN_LIST_WORDS ? STR_TOO_FEW : undefined;
  };
  return <Show when={text()}>{(line) => <p class={styles["unfinished"]} role="status">{line()}</p>}</Show>;
}

function TabBody<RawData extends CardsRawData, Extra>(props: Step1Props<RawData, Extra> & { tab: Step1Tab; isEmpty: boolean }): JSX.Element {
  const { state, tab, isEmpty } = props;
  switch (tab.kind) {
    case "image":
      return <ImageSearch state={tab.search} />;
    case "audio":
      return <AudioTab base={state.base} />;
    case "text":
      return isEmpty ? <SingleList state={tab.list} /> : <NonEmpty state={state} />;
    case "dual-list":
      return isEmpty ? <DualList state={tab.list} /> : <NonEmpty state={state} />;
  }
}

/** The list was made: its words are changed on the cards. */
function NonEmpty<RawData extends CardsRawData, Extra>(props: Step1Props<RawData, Extra>): JSX.Element {
  const { state } = props;
  return (
    <>
      <SidebarEmpty
        label={STR_NONEMPTY_LIST_LABEL}
        imagePath="module/_groups/cards/edit/sidebar/edit-words.svg"
        imageOffset={32}
        clear={
          <ButtonRect kind="text" color="blue" testId="cards.clearList" host={{ "data-slot": "clear", ref: onCapture("click", () => state.confirmClear.setNeq(true)) }}>
            {STR_CREATE_NEW_LIST}
          </ButtonRect>
        }
      >
        {/* While the question is open its empty element takes the place of the label (step_1/dom.rs:240-268). */}
        <Show when={state.confirmClear.signal()}>
          <span style={{ display: "none" }} />
        </Show>
      </SidebarEmpty>
      <Show when={state.confirmClear.signal()}>
        <ConfirmDeleteList
          onCancel={() => state.confirmClear.setNeq(false)}
          onConfirm={() => {
            state.confirmClear.setNeq(false);
            clearAll(state.base);
          }}
        />
      </Show>
    </>
  );
}

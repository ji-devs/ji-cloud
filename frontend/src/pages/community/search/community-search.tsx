// The members and circles a search found (frontend/apps/crates/entry/community/src/search/dom.rs).
//
// Consumers: router. Cases: community-search.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { CommunitySearchQuery } from "../../../contract/index";
import { onCapture } from "../../../lib/listen";
import { getUserId } from "../../../lib/user";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { CircleCard } from "../cards/circle-card";
import { MemberCard } from "../cards/member-card";
import styles from "./community-search.module.css";
import { createSearchState, loadMoreCircles, loadMoreMembers, search, type CommunitySearchState, type Results } from "./state";

const STR_WE_FOUND = "We found";
const STR_AND = "and";
const STR_FOR = "for";
const STR_MEMBERS = "Members";
const STR_CIRCLES = "Circles";
const STR_SEE_MORE = "See more";

export interface CommunitySearchProps {
  /** Read once: the router makes a new page for another search. */
  query: CommunitySearchQuery;
}

// Legacy behavior: nothing tells that the search is running; it says "0 Members and 0 Circles" until the answers
// (search/dom.rs:37-79, PB-Q-community-28).
export function CommunitySearch(props: CommunitySearchProps): JSX.Element {
  const state = createSearchState(props.query);
  const currentUserId = getUserId();
  search(state);
  let members: HTMLElement | undefined;
  let circles: HTMLElement | undefined;
  return (
    <div data-component="CommunitySearch" class={styles["host"]}>
      <h2 class={styles["found"]}>
        {STR_WE_FOUND} <CountLink count={state.members.count.signal()} label={STR_MEMBERS} section={() => members} /> {STR_AND}{" "}
        <CountLink count={state.circles.count.signal()} label={STR_CIRCLES} section={() => circles} /> {STR_FOR} <strong>{state.query.q}</strong>
      </h2>
      <section class={styles["section"]} ref={members}>
        <SectionTitle label={STR_MEMBERS} count={state.members.count.signal()} />
        <For each={state.members.items.signal()}>{(member) => <MemberCard member={member} currentUserId={currentUserId} />}</For>
        <SeeMore state={state} results={state.members} onClick={() => loadMoreMembers(state)} />
      </section>
      <section class={styles["section"]} ref={circles}>
        <SectionTitle label={STR_CIRCLES} count={state.circles.count.signal()} />
        <For each={state.circles.items.signal()}>{(circle) => <CircleCard circle={circle} />}</For>
        <SeeMore state={state} results={state.circles} onClick={() => loadMoreCircles(state)} />
      </section>
    </div>
  );
}

/** Legacy behavior: a link without an address, which the keyboard does not reach (search/dom.rs:40-47, 51-58, PB-Q-community-30). */
function CountLink(props: { count: number; label: string; section: () => HTMLElement | undefined }): JSX.Element {
  return (
    <a class={styles["countLink"]} ref={onCapture("click", () => props.section()?.scrollIntoView({ behavior: "smooth" }))}>
      {props.count} {props.label}
    </a>
  );
}

function SectionTitle(props: { label: string; count: number }): JSX.Element {
  return (
    <h4 class={styles["title"]}>
      {props.label}
      {" ("}
      {props.count}
      {")"}
    </h4>
  );
}

function SeeMore(props: { state: CommunitySearchState; results: Results<unknown>; onClick: () => void }): JSX.Element {
  return (
    <div class={styles["seeMore"]}>
      <Show when={props.results.count.signal() > props.results.items.signal().length}>
        <ButtonRect color="blue" disabled={props.state.loader.isLoading()} host={{ ref: onCapture("click", () => props.onClick()) }}>
          {STR_SEE_MORE}
        </ButtonRect>
      </Show>
    </div>
  );
}

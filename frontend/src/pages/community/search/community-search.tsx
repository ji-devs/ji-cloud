// The members and circles a search found (frontend/apps/crates/entry/community/src/search/dom.rs).
//
// Consumers: router. Cases: community-search.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { CommunitySearchQuery } from "../../../contract/index";
import { onCapture } from "../../../lib/listen";
import { getUserId } from "../../../lib/user";
import { CircleCard } from "../cards/circle-card";
import { MemberCard } from "../cards/member-card";
import { SeeMore } from "../see-more";
import styles from "./community-search.module.css";
import { search } from "./state";

const STR_WE_FOUND = "We found";
const STR_AND = "and";
const STR_FOR = "for";
const STR_MEMBERS = "Members";
const STR_CIRCLES = "Circles";

export interface CommunitySearchProps {
  /** Read once: the router makes a new page for another search. */
  query: CommunitySearchQuery;
}

export function CommunitySearch(props: CommunitySearchProps): JSX.Element {
  const state = search(props.query);
  const currentUserId = getUserId();
  let members: HTMLElement | undefined;
  let circles: HTMLElement | undefined;
  const found = (): { members: number; circles: number } | null => {
    const [foundMembers, foundCircles] = [state.members.shown.signal(), state.circles.shown.signal()];
    return foundMembers === null || foundCircles === null ? null : { members: foundMembers.count, circles: foundCircles.count };
  };
  return (
    <div data-component="CommunitySearch" class={styles["host"]}>
      <Show when={found() !== null} fallback={<progress class={styles["progress"]} />}>
        <h2 class={styles["found"]}>
          {STR_WE_FOUND} <CountLink count={found()?.members} label={STR_MEMBERS} section={() => members} /> {STR_AND}{" "}
          <CountLink count={found()?.circles} label={STR_CIRCLES} section={() => circles} />
          <Show when={state.query.q !== ""}>
            {" "}
            {STR_FOR} <strong>{state.query.q}</strong>
          </Show>
        </h2>
        <section class={styles["section"]} ref={members}>
          <SectionTitle label={STR_MEMBERS} count={found()?.members} />
          <For each={state.members.shown.signal()?.items}>{(member) => <MemberCard member={member} currentUserId={currentUserId} />}</For>
          <SeeMore listing={state.members} class={styles["seeMore"]} />
        </section>
        <section class={styles["section"]} ref={circles}>
          <SectionTitle label={STR_CIRCLES} count={found()?.circles} />
          <For each={state.circles.shown.signal()?.items}>{(circle) => <CircleCard circle={circle} />}</For>
          <SeeMore listing={state.circles} class={styles["seeMore"]} />
        </section>
      </Show>
    </div>
  );
}

/** Scrolls to the part. */
function CountLink(props: { count: number | undefined; label: string; section: () => HTMLElement | undefined }): JSX.Element {
  return (
    <button type="button" class={styles["countLink"]} ref={onCapture("click", () => props.section()?.scrollIntoView({ behavior: "smooth" }))}>
      {props.count} {props.label}
    </button>
  );
}

function SectionTitle(props: { label: string; count: number | undefined }): JSX.Element {
  return (
    <h4 class={styles["title"]}>
      {props.label}
      {" ("}
      {props.count}
      {")"}
    </h4>
  );
}

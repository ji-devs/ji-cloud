// All members, page by page (frontend/apps/crates/entry/community/src/members_list).
//
// Consumers: router. Cases: lists.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { getUserId } from "../../../lib/user";
import type { PublicUser } from "../../../contract/index";
import { MemberCard } from "../cards/member-card";
import { orFail } from "../request-failed";
import { CommunityPagination } from "./community-pagination";
import styles from "./members-list.module.css";
import { createPagedList } from "./paged-list";

const STR_MEMBERS = "Members";

export function MembersList(): JSX.Element {
  const currentUserId = getUserId();
  const list = createPagedList<PublicUser>({
    clearsWhileLoading: true,
    browse: async (paging, run, client) => {
      const { users, totalUserCount } = orFail(await run(client.withAuth("user.public_user.BrowsePublicUser", {}, { ...paging, orderBy: "assetCount" })));
      return { items: users, total: totalUserCount };
    },
  });
  list.load();
  return (
    <div data-component="MembersList" class={styles["host"]}>
      <div class={styles["header"]}>
        <h1 class={styles["title"]}>{STR_MEMBERS}</h1>
        <span class={styles["count"]}>{list.totalCount.signal() ?? ""}</span>
      </div>
      <Show when={list.items.signal()} keyed fallback={<progress />}>
        {(members) => <For each={members}>{(member) => <MemberCard member={member} currentUserId={currentUserId} />}</For>}
      </Show>
      <CommunityPagination list={list} host={{ class: styles["pagination"] }} />
    </div>
  );
}

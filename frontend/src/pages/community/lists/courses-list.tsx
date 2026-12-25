// All published courses, page by page; a click plays one (frontend/apps/crates/entry/community/src/courses_list).
//
// Consumers: router. Cases: lists.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { CourseId, CourseResponse } from "../../../contract/index";
import { createMutable } from "../../../lib/mutable";
import { PlayerPopup } from "../../../ui/player-popup/player-popup";
import { AssetTile } from "../cards/asset-tile";
import { orFail } from "../request-failed";
import { PerEmission } from "../per-emission";
import { CommunityPagination } from "./community-pagination";
import styles from "./courses-list.module.css";
import { createPagedList } from "./paged-list";

const STR_COURSES = "Courses";

export function CoursesList(): JSX.Element {
  const playCourse = createMutable<CourseId | null>(null);
  const list = createPagedList<CourseResponse>({
    clearsWhileLoading: true,
    browse: async (paging, run, client) => {
      const { courses, totalCourseCount } = orFail(await run(client.withAuth("course.Browse", {}, { ...paging, orderBy: "playCount", draftOrLive: "live" })));
      return { items: courses, total: totalCourseCount };
    },
  });
  list.load();
  return (
    <div data-component="CoursesList" class={styles["host"]}>
      <div class={styles["header"]}>
        <h1 class={styles["title"]}>{STR_COURSES}</h1>
        <span class={styles["count"]}>{list.totalCount.signal() ?? ""}</span>
      </div>
      <Show when={list.items.signal()} keyed fallback={<progress />}>
        {(courses) => <For each={courses}>{(course) => <AssetTile asset={{ course }} onClick={() => playCourse.set(course.id)} />}</For>}
      </Show>
      <CommunityPagination list={list} host={{ class: styles["pagination"] }} />
      <PerEmission of={playCourse}>
        {(courseId) => <PlayerPopup assetId={{ courseId }} onClose={() => playCourse.set(null)} />}
      </PerEmission>
    </div>
  );
}

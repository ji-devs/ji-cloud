// The top members, circles and courses (frontend/apps/crates/entry/community/src/landing/{state,actions}.rs).
//
// Consumers: community-landing. Cases: community-landing.test.tsx.
import type { Circle, CourseId, CourseResponse, PublicUser } from "../../../contract/index";
import { createAsyncLoader } from "../../../lib/async-loader";
import { createMutable, type Mutable } from "../../../lib/mutable";
import { loading, orFail } from "../request-failed";

export interface LandingState {
  /** Each list is null until it has loaded. */
  readonly topMembers: Mutable<readonly PublicUser[] | null>;
  readonly topCircles: Mutable<readonly Circle[] | null>;
  readonly topCourses: Mutable<readonly CourseResponse[] | null>;
  readonly playCourse: Mutable<CourseId | null>;
}

export function createLandingState(): LandingState {
  return {
    topMembers: createMutable<readonly PublicUser[] | null>(null),
    topCircles: createMutable<readonly Circle[] | null>(null),
    topCourses: createMutable<readonly CourseResponse[] | null>(null),
    playCourse: createMutable<CourseId | null>(null),
  };
}

export function loadData(state: LandingState): void {
  createAsyncLoader().load(loading(async (run, client) => {
    const loadMembers = async (): Promise<void> => {
      // Legacy behavior: members of the JI team are left out of the "top 10" (landing/actions.rs:36, PB-Q-community-10).
      const query = { pageLimit: 10, orderBy: "assetCount", badge: "noBadge,masterTeacher" } as const;
      state.topMembers.set(orFail(await run(client.withAuth("user.public_user.BrowsePublicUser", {}, query))).users);
    };
    const loadCircles = async (): Promise<void> => {
      state.topCircles.set(orFail(await run(client.withAuth("circle.Browse", {}, { pageLimit: 5, orderBy: "memberCount" }))).circles);
    };
    const loadCourses = async (): Promise<void> => {
      const query = { pageLimit: 10, orderBy: "playCount", draftOrLive: "live" } as const;
      state.topCourses.set(orFail(await run(client.withAuth("course.Browse", {}, query))).courses);
    };
    await run(Promise.all([loadMembers(), loadCircles(), loadCourses()]));
  }));
}

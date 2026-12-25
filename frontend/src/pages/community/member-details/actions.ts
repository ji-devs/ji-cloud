// The requests of a member's page (frontend/apps/crates/entry/community/src/member_details/actions.rs).
//
// Consumers: member-details. Cases: member-details.test.tsx.
import type { Client, PatchProfileRequest, PublicUser, UserProfile } from "../../../contract/index";
import type { Run } from "../../../lib/async-loader";
import { unwrapOkJi } from "../../../lib/crash";
import { countryFromGoogleLocation } from "../../../lib/location";
import { setUser } from "../../../lib/user";
import { orTodo } from "../or-todo";
import type { MemberDetailsState } from "./state";

/** Three rounds, one after the other (actions.rs:33-62, PB-Q-community-32). */
export function loadData(state: MemberDetailsState): void {
  state.loader.load(async (run, client) => {
    await loadMember(state, run, client);
    await loadCreations(state, run, client);
    await loadNetwork(state, run, client);
  });
}

async function loadMember(state: MemberDetailsState, run: Run, client: Client): Promise<void> {
  const member = orTodo(await run(client.withAuth("user.public_user.Get", { user_id: state.memberId })));
  state.isFollowing.set(member.following);
  state.member.set(member);
}

// Legacy behavior: only the first page of each kind is asked for (actions.rs:97-193, PB-Q-community-44).
async function loadCreations(state: MemberDetailsState, run: Run, client: Client): Promise<void> {
  const query = { authorId: state.memberId, draftOrLive: "live" } as const;
  const jigs = async (): Promise<void> => {
    const answer = unwrapOkJi(await run(client.withAuth("jig.Browse", {}, query)));
    state.jigs.set({ items: answer.jigs, count: answer.totalJigCount });
  };
  const playlists = async (): Promise<void> => {
    const answer = unwrapOkJi(await run(client.withAuth("playlist.Browse", {}, query)));
    state.playlists.set({ items: answer.playlists, count: answer.totalPlaylistCount });
  };
  const resources = async (): Promise<void> => {
    const answer = unwrapOkJi(await run(client.withAuth("resource.Browse", {}, query)));
    state.resources.set({ items: answer.resources, count: answer.totalResourceCount });
  };
  const courses = async (): Promise<void> => {
    const answer = unwrapOkJi(await run(client.withAuth("course.Browse", {}, query)));
    state.courses.set({ items: answer.courses, count: answer.totalCourseCount });
  };
  await run(Promise.all([jigs(), playlists(), resources(), courses()]));
}

async function loadNetwork(state: MemberDetailsState, run: Run, client: Client): Promise<void> {
  const path = { user_id: state.memberId };
  const circles = async (): Promise<void> => {
    const answer = orTodo(await run(client.withAuth("circle.Browse", {}, { users: state.memberId })));
    state.circles.set({ items: answer.circles, count: answer.totalCircleCount });
  };
  const following = async (): Promise<void> => {
    const answer = unwrapOkJi(await run(client.withAuth("user.public_user.BrowseFollowing", path, {})));
    state.following.set({ items: answer.followings, count: answer.totalFollowingCount });
  };
  const followers = async (): Promise<void> => {
    const answer = unwrapOkJi(await run(client.withAuth("user.public_user.BrowseFollowers", path, {})));
    state.followers.set({ items: answer.followers, count: answer.totalFollowerCount });
  };
  await run(Promise.all([circles(), following(), followers()]));
}

export function setFollowing(state: MemberDetailsState, follow: boolean): void {
  state.loader.load(async (run, client) => {
    orTodo(await run(client.withAuth(follow ? "user.public_user.Follow" : "user.public_user.Unfollow", { user_id: state.memberId })));
    state.isFollowing.set(follow);
  });
}

/** Legacy behavior: every popup sends the whole profile (actions.rs:227-253, PB-Q-community-39). */
export function profileToPatchProfileRequest(profile: UserProfile): PatchProfileRequest {
  return {
    username: profile.username,
    given_name: profile.given_name,
    family_name: profile.family_name,
    profile_image: profile.profile_image,
    bio: profile.bio,
    language_app: profile.language_app,
    language_emails: profile.language_emails,
    languages_spoken: profile.languages_spoken,
    languages_spoken_public: profile.languages_spoken_public,
    timezone: profile.timezone,
    opt_into_edu_resources: profile.opt_into_edu_resources,
    organization_public: profile.organization_public,
    persona_public: profile.persona_public,
    location_public: profile.location_public,
    bio_public: profile.bio_public,
    organization: profile.organization ?? null,
    persona: profile.persona ?? [],
    subjects: profile.subjects ?? [],
    age_ranges: profile.age_ranges ?? [],
    affiliations: profile.affiliations ?? [],
    location: profile.location ?? null,
  };
}

/**
 * user_to_public_user. Legacy behavior: fields the user keeps private show too, until the page is loaded again
 * (actions.rs:266-288, PB-Q-community-35).
 */
export function profileToPublicUser(profile: UserProfile): PublicUser {
  const country = countryFromGoogleLocation(profile.location);
  return {
    id: profile.id,
    username: profile.username,
    givenName: profile.given_name,
    familyName: profile.family_name,
    profileImage: profile.profile_image,
    ...(profile.organization === undefined ? {} : { organization: profile.organization }),
    circles: profile.circles ?? [],
    bio: profile.bio,
    badge: profile.badge,
    languagesSpoken: profile.languages_spoken,
    persona: profile.persona ?? [],
    ...(country === undefined ? {} : { countryShort: country.code, countryLong: country.name }),
    jigCount: profile.jig_count,
    resourceCount: profile.resource_count,
    courseCount: profile.course_count,
    playlistCount: profile.playlist_count,
    totalAssetCount: profile.total_asset_count,
    following: false,
  };
}

/** Legacy behavior: the popup closes before the request, so a failed one loses the edit (actions.rs:227-230, PB-Q-community-40). */
export function saveProfileChanges(state: MemberDetailsState, profile: UserProfile): void {
  state.activePopup.set(null);
  state.loader.load(async (run, client) => {
    orTodo(await run(client.withAuth("user.profile.Patch", {}, profileToPatchProfileRequest(profile))));
    setUser(profile);
    state.member.set(profileToPublicUser(profile));
  });
}

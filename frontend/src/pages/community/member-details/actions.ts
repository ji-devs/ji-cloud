// The requests of a member's page (frontend/apps/crates/entry/community/src/member_details/actions.rs).
//
// Consumers: member-details. Cases: member-details.test.tsx.
import type { PatchProfileRequest, PublicUser, UserProfile } from "../../../contract/index";
import { unwrapJi } from "../../../lib/crash";
import { countryFromGoogleLocation } from "../../../lib/location";
import { getUser, setUser } from "../../../lib/user";
import { addToListing, takeFromListing } from "../listing";
import { acting, loading, orFail } from "../request-failed";
import type { MemberDetailsState } from "./state";

export function loadData(state: MemberDetailsState): void {
  state.loader.load(loading(async (run, client) => {
    const member = orFail(await run(client.withAuth("user.public_user.Get", { user_id: state.memberId })));
    state.isFollowing.set(member.following);
    state.member.set(member);
  }, () => state.activePopup.get() !== null));
  for (const listing of [state.jigs, state.playlists, state.resources, state.courses, state.circles, state.following, state.followers]) listing.load();
}

export function setFollowing(state: MemberDetailsState, follow: boolean): void {
  state.followLoader.load(acting(async (run, client) => {
    orFail(await run(client.withAuth(follow ? "user.public_user.Follow" : "user.public_user.Unfollow", { user_id: state.memberId })));
    state.isFollowing.set(follow);
    const me = profileToPublicUser(unwrapJi(getUser()));
    if (follow) addToListing(state.followers, me);
    else takeFromListing(state.followers, me.id);
  }));
}

/** What a popup changes; null takes the workplace or the place away. */
export type ProfileChange = Pick<
  PatchProfileRequest,
  "bio" | "bio_public" | "profile_image" | "location" | "location_public" | "organization" | "organization_public" | "persona" | "persona_public" | "languages_spoken" | "languages_spoken_public"
>;

export function changedProfile(user: UserProfile, change: ProfileChange): UserProfile {
  const { organization: before, ...others } = user;
  const { organization: chosen, ...rest } = change;
  const organization = chosen === undefined ? before : (chosen ?? undefined);
  return { ...others, ...rest, ...(organization === undefined ? {} : { organization }) };
}

/** The user as others see them, so without what they keep private. */
export function profileToPublicUser(profile: UserProfile): PublicUser {
  const country = profile.location_public ? countryFromGoogleLocation(profile.location) : undefined;
  return {
    id: profile.id,
    username: profile.username,
    givenName: profile.given_name,
    familyName: profile.family_name,
    profileImage: profile.profile_image,
    ...(profile.organization === undefined || !profile.organization_public ? {} : { organization: profile.organization }),
    circles: profile.circles ?? [],
    ...(profile.bio_public ? { bio: profile.bio } : {}),
    badge: profile.badge,
    ...(profile.languages_spoken_public ? { languagesSpoken: profile.languages_spoken } : {}),
    ...(profile.persona_public ? { persona: profile.persona ?? [] } : {}),
    ...(country === undefined ? {} : { countryShort: country.code, countryLong: country.name }),
    jigCount: profile.jig_count,
    resourceCount: profile.resource_count,
    courseCount: profile.course_count,
    playlistCount: profile.playlist_count,
    totalAssetCount: profile.total_asset_count,
    following: false,
  };
}

/** The popup stays open until the change is saved. */
export function saveProfileChange(state: MemberDetailsState, change: ProfileChange): void {
  state.saveLoader.load(acting(async (run, client) => {
    orFail(await run(client.withAuth("user.profile.Patch", {}, change)));
    const profile = changedProfile(unwrapJi(getUser()), change);
    state.activePopup.set(null);
    setUser(profile);
    state.member.set(profileToPublicUser(profile));
  }));
}

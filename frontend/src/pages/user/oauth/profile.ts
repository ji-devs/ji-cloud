// The profile Google gave, as the URL of the registration page carries it. Consumers: login, OauthPage.
import type { OAuthUserProfile, RouteOAuthUserProfile } from "../../../contract/index";

/** What the answer leaves out is null here, as serde reads it, so the URL does not name it. */
export function oAuthUserProfileToRoute(profile: OAuthUserProfile): RouteOAuthUserProfile {
  return {
    email: profile.email,
    name: profile.name ?? null,
    profile_picture: profile.profilePicture ?? null,
    given_name: profile.givenName ?? null,
    family_name: profile.familyName ?? null,
    locale: profile.locale ?? null,
  };
}

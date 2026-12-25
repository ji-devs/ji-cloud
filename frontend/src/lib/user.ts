// The page's user record under the names of utils/src/init/user.rs, with the shared client bound.
//
// Owns: init and refresh with the page's client; everything else is lib/auth's one user store, re-exported, so there
// is a single USER per page. Consumers: every bundle's start (init), the paywall checks, the pages.
// Cases: auth.test.ts.
import { createBrowserAuthEnv, initUser, refreshUser } from "./auth";

export {
  getPlanTier,
  getPlanType,
  getSchoolId,
  getUser,
  getUserEmail,
  getUserId,
  isUserSet,
  setUser,
  withUser,
} from "./auth";

/** user::init (user.rs:15-29). The rest of the user store crashes until this has settled. */
export function init(): Promise<void> {
  return initUser(createBrowserAuthEnv());
}

/** user::refresh (user.rs:31-37). */
export function refresh(): Promise<void> {
  return refreshUser(createBrowserAuthEnv());
}

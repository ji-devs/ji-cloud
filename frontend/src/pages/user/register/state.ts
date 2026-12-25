// The steps of a registration and what each hands to the next (frontend/apps/crates/entry/user/src/register/state.rs).
// The old debug setting that opened a later step was always off (src/debug.rs) and is left out.
import type { RouteOAuthUserProfile } from "../../../contract/index";

export interface Step1Data {
  readonly firstname: string;
  readonly lastname: string;
  readonly username: string;
  readonly oauthProfile: RouteOAuthUserProfile | null;
}

export interface Step2Data {
  /** The chosen place as JSON text. */
  readonly locationJson: string;
  /** A code of EMAIL_LANGUAGES. */
  readonly language: string;
  readonly persona: readonly string[];
  readonly organization: string | null;
  readonly marketing: boolean;
}

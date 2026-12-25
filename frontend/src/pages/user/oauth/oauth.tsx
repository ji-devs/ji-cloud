// The page Google comes back to, at /user/login-oauth and /user/register-oauth: empty while the session is made
// (frontend/apps/crates/entry/user/src/oauth/dom.rs).
// Legacy behavior: it posts the one-time code again each time it is shown, also after the browser's Back (dom.rs:13-15,
// PB-Q-user-auth-52), and shows nothing meanwhile (PB-Q-user-auth-13).
// Consumers: pages/user/router.tsx.
import type { JSX } from "@solidjs/web";
import type { OauthData, OAuthUrlKind } from "../../../contract/index";
import { createAsyncLoader } from "../../../lib/async-loader";
import { finalize } from "./actions";

export interface OauthPageProps {
  /** Both are read once. */
  readonly data: OauthData;
  readonly redirectKind: OAuthUrlKind;
}

export function OauthPage(props: OauthPageProps): JSX.Element {
  const { data, redirectKind } = props;
  // spawn_local: one task, which nothing replaces and which goes on when the page is gone.
  createAsyncLoader().load((run, client) => finalize(run, client, data, redirectKind));
  return <div />;
}

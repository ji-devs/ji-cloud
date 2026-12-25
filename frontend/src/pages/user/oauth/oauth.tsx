// The page Google comes back to, at /user/login-oauth and /user/register-oauth: a spinner while the session is made
// (frontend/apps/crates/entry/user/src/oauth/dom.rs).
// It posts the one-time code again each time it is shown, also after the browser's Back; then it says that it failed.
// Without a code, as after refusing at Google, there is nothing to ask the server.
// Consumers: pages/user/router.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { OauthData, OAuthUrlKind } from "../../../contract/index";
import { createAsyncLoader } from "../../../lib/async-loader";
import { createMutable } from "../../../lib/mutable";
import { WindowLoaderBlock } from "../../../ui/window-loader-block/window-loader-block";
import { LinkFailed } from "../link-failed";
import { finalize } from "./actions";

const STR_FAILED_TITLE = "Signing in with Google didn’t work";
const STR_FAILED = "Please go to login and try again.";

export interface OauthPageProps {
  /** Both are read once. */
  readonly data: OauthData;
  readonly redirectKind: OAuthUrlKind;
}

export function OauthPage(props: OauthPageProps): JSX.Element {
  const { data, redirectKind } = props;
  // spawn_local: one task, which nothing replaces and which goes on when the page is gone.
  const isFailed = createMutable(data.Google === "");
  if (!isFailed.get()) createAsyncLoader().load((run, client) => finalize(run, client, data, redirectKind, () => isFailed.set(true)));
  return (
    <div>
      <Show when={isFailed.signal()} fallback={<WindowLoaderBlock visible />}>
        <LinkFailed title={STR_FAILED_TITLE} message={STR_FAILED} />
      </Show>
    </div>
  );
}

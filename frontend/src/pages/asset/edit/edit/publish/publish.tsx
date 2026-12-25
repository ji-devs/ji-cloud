// The publish page of an asset, and what follows a publication
// (frontend/apps/crates/entry/asset/edit/src/edit/publish/{dom,state}.rs). Consumer: ../edit-main.tsx, for the publish
// routes of JIGs, playlists and courses and the landing page of a resource.
// Cases: publish.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { Asset } from "../../../../../contract/index";
import { createMutable } from "../../../../../lib/mutable";
import { routedEffect } from "../../../../../lib/routed";
import type { AssetEditState } from "../state";
import { PostPublish } from "./post/post-publish";
import { PrePublish } from "./pre-publish";

export interface PublishProps {
  /** Read once: every route set builds the page again. */
  readonly editor: AssetEditState;
}

export function Publish(props: PublishProps): JSX.Element {
  const { editor } = props;
  // None until the asset is published from this page.
  const published = createMutable<Asset | null>(null);
  // "End" in the sidebar sets this page's route again: the form comes back.
  const shownFor = editor.route.get();
  routedEffect(
    () => editor.route.signal(),
    (route) => {
      if (route !== shownFor) published.set(null);
    },
  );
  return (
    <span data-slot="main">
      <Show when={published.signal()} keyed fallback={<PrePublish editor={editor} onPublished={(asset) => published.set(asset)} />}>
        {(asset) => <PostPublish editor={editor} asset={asset} />}
      </Show>
    </span>
  );
}

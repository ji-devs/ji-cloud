// The image tags of the database, and SYNC, which makes them those of the product (admin/src/images/tags/dom.rs).
// Consumer: pages/admin/router. Cases: tags.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { onCapture } from "../../../../lib/listen";
import { PageFailed } from "../../../../ui/page-message/page-message";
import { WindowLoaderBlock } from "../../../../ui/window-loader-block/window-loader-block";
import { loadTags, syncAll } from "./actions";
import { createImageTagsState } from "./state";

const STR_SYNC = "SYNC";
const STR_CURRENT_TAGS = "Current tags:";

export function ImageTagsPage(): JSX.Element {
  const state = createImageTagsState();
  loadTags(state);
  return (
    <div style={{ margin: "20px" }}>
      <WindowLoaderBlock visible={state.loader.isLoading()} />
      <Show when={!state.isFailed.signal()} fallback={<PageFailed onRetry={() => loadTags(state)} />}>
        <button style={{ "font-size": "xx-large" }} ref={onCapture("click", () => syncAll(state))}>{STR_SYNC}</button>
        <h2>{STR_CURRENT_TAGS}</h2>
        <ul>
          <For each={state.list.signal() ?? []}>{(tag) => <li>{tag.display_name}</li>}</For>
        </ul>
      </Show>
    </div>
  );
}

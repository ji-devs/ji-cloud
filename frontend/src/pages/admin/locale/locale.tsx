// The localization page (admin/src/locale/dom.rs). Consumer: pages/admin/router. Cases: locale.test.tsx.
//
// Legacy behavior: the cover stays for good and nothing is asked of the server (locale/state.rs:28-35, PB-Q-admin-media-37);
// the table below it is whole but never shown.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { WindowLoaderBlock } from "../../../ui/window-loader-block/window-loader-block";
import { LocaleOuter } from "./locale-outer";
import { createLoaderState } from "./state";

export function LocalePage(): JSX.Element {
  const inner = createLoaderState();
  return (
    <span>
      <Show when={inner.signal()} keyed fallback={<WindowLoaderBlock visible />}>
        {(state) => <LocaleOuter state={state} />}
      </Show>
    </span>
  );
}

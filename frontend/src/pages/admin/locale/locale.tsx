// The localization page. Consumer: pages/admin/router. Cases: locale.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { createAsyncLoader } from "../../../lib/async-loader";
import { createMutable } from "../../../lib/mutable";
import { PageFailed } from "../../../ui/page-message/page-message";
import { WindowLoaderBlock } from "../../../ui/window-loader-block/window-loader-block";
import { LocaleOuter } from "./locale-outer";
import { loadLocaleState, type LocaleState } from "./state";

export function LocalePage(): JSX.Element {
  const inner = createMutable<LocaleState | "failed" | null>(null);
  const loader = createAsyncLoader();
  const load = (): void => {
    inner.set(null);
    loader.load(async (run, client) => { inner.set((await run(loadLocaleState(client))) ?? "failed"); });
  };
  load();
  return (
    <span>
      <Show when={inner.signal()} keyed fallback={<WindowLoaderBlock visible />}>
        {(state) => (state === "failed" ? <PageFailed onRetry={load} /> : <LocaleOuter state={state} />)}
      </Show>
    </span>
  );
}

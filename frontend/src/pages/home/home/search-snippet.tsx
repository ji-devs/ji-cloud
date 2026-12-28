// The activity of a JIG that a search matched, and the matched text, on the back of its card
// (frontend/apps/crates/entry/home/src/home/dom/search_snippet.rs, render_search_snippet).
//
// Consumers: flippable-asset-card. Cases: flippable-asset-card.test.tsx, snippet.test.ts.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { JigResponse } from "../../../contract/index";
import { defaultJigPlayerOptions } from "../../../lib/asset";
import { onCapture } from "../../../lib/listen";
import { routeToString } from "../../../lib/routes";
import { matchedActivityLabel, parseSnippet } from "./snippet";

export interface SearchSnippetProps {
  /** Read once. */
  jig: JigResponse;
}

export function SearchSnippet(props: SearchSnippetProps): JSX.Element {
  const { jig } = props;
  const parts = parseSnippet(jig.snippet ?? "");
  // The options of the card's Play button, so that the play quota counts here too.
  const hrefTo = (moduleId: string): string =>
    routeToString({ Asset: { Play: { Jig: [jig.id, moduleId, { ...defaultJigPlayerOptions(), quota: true }] } } });
  return (
    <Show when={parts.length > 0 || jig.matchedActivity != null}>
      <div data-slot="snippet" style={{ display: "grid", "row-gap": "4px" }}>
        <Show when={jig.matchedActivity} keyed>
          {(matched) => (
            <a
              href={hrefTo(matched.moduleId)}
              style={{ color: "var(--main-blue)", "font-weight": "500", "text-decoration": "none" }}
              // The click does not reach the description, which would close.
              ref={onCapture("click", (event) => event.stopPropagation())}
            >
              {matchedActivityLabel(matched)}
            </a>
          )}
        </Show>
        <Show when={parts.length > 0}>
          <div
            dir="auto"
            style={{
              display: "-webkit-box",
              "-webkit-line-clamp": "2",
              "-webkit-box-orient": "vertical",
              overflow: "hidden",
              color: "var(--dark-gray-6)",
            }}
          >
            <For each={parts}>
              {(part) => (
                <Show when={part.highlighted} fallback={part.text}>
                  <mark style={{ "background-color": "var(--light-orange-3)", color: "inherit", "font-weight": "600", "border-radius": "2px", padding: "0 1px" }}>
                    {part.text}
                  </mark>
                </Show>
              )}
            </For>
          </div>
        </Show>
      </div>
    </Show>
  );
}

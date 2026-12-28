// A release build offers neither Tracing nor Word Puzzles, but a JIG that has them keeps them: both stand in the sidebar
// and open in their own editors.
import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Body } from "../../../../contract/index";
import { AssetEdit } from "./asset-edit";
import { JIG, jigResponse, module, moduleDraft, settle, stubServer, uuid, type Server } from "./testing";

vi.mock("../../../../lib/env", async (original) => ({ ...(await original<object>()), REMOTE_TARGET: "release" }));

let server: Server;
let dispose = (): void => undefined;
beforeEach(() => {
  server = stubServer();
  vi.stubGlobal("ResizeObserver", class {
    observe(): void { /* jsdom has no layout. */ }
    unobserve(): void { /* the same */ }
    disconnect(): void { /* the same */ }
  });
  localStorage.setItem("onboarding", "hidden");
});
afterEach(async () => {
  dispose();
  document.body.innerHTML = "";
  localStorage.clear();
  await settle();
});

const testId = (id: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(`[data-testid="jigEditor.${id}"]`)];

it("a release build still shows and opens the Tracing and Word Puzzles modules that a JIG has", async () => {
  server.on(`GET /v1/jig/${JIG}/draft`, { body: jigResponse([module(1, "Cover"), module(2, "Tracing"), module(3, "WordPuzzles")]) });
  const kinds: [number, string, Body][] = [[2, "tracing", { tracing: { content: null } }], [3, "word-puzzles", { wordPuzzles: { content: null } }]];
  for (const [n, , body] of kinds) {
    const draft = moduleDraft(n);
    server.on(`GET /v1/jig/module/draft/${uuid(n)}`, { body: { module: { ...draft.module, body } } });
  }
  const root = document.body.appendChild(document.createElement("div"));
  dispose = render(() => <AssetEdit assetId={{ JigId: JIG }} route={{ Jig: [JIG, "Landing"] }} />, root);
  await settle();
  const offered = testId("moduleOption").map((card) => card.dataset["moduleKind"]);
  expect(offered).toHaveLength(11);
  expect(offered).not.toContain("tracing");
  expect(offered).not.toContain("word-puzzles");
  for (const [at, [n, slug]] of kinds.entries()) {
    testId("spot")[at]?.click();
    flush();
    await settle();
    const frame = document.querySelector("iframe");
    expect(new URL(frame?.src ?? "").pathname).toBe(`/module/${slug}/edit/jig/${JIG}/${uuid(n)}`);
  }
});

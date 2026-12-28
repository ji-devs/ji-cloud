import { createRoot, flush } from "solid-js";
import { afterEach, expect, it, vi } from "vitest";
import { showChatWhile } from "./chat";
import { createMutable } from "./mutable";

afterEach(() => {
  delete window.HubSpotConversations;
  delete window.hsConversationsOnReady;
});

function follow() {
  const wanted = createMutable(true);
  const dispose = createRoot((stop) => {
    showChatWhile(() => wanted.signal());
    return stop;
  });
  flush();
  return { wanted, dispose };
}

it("shows the chat while it is wanted, and not after the page is gone", () => {
  const widget = { load: vi.fn(), remove: vi.fn() };
  window.HubSpotConversations = { widget };
  const { wanted, dispose } = follow();
  expect(widget.load).toHaveBeenCalledTimes(1);
  wanted.set(false);
  flush();
  expect(widget.remove).toHaveBeenCalled();
  expect(widget.load).toHaveBeenCalledTimes(1);
  wanted.set(true);
  flush();
  widget.remove.mockClear();
  dispose();
  expect(widget.remove).toHaveBeenCalled();
});

it("waits for a script that comes later", () => {
  const { wanted, dispose } = follow();
  wanted.set(false);
  flush();
  const widget = { load: vi.fn(), remove: vi.fn() };
  window.HubSpotConversations = { widget };
  for (const ready of window.hsConversationsOnReady ?? []) ready();
  expect(widget.load).not.toHaveBeenCalled();
  wanted.set(true);
  flush();
  expect(widget.load).toHaveBeenCalledTimes(1);
  dispose();
});

import { flush } from "solid-js";
import { afterEach, expect, it, vi } from "vitest";
import { fixtures } from "../../../../../contract/index";
import { click, component, createHarness, find, loadedPlayer, makeJig, mount, signIn } from "../testing";
import { Sidebar } from "./sidebar";

vi.mock("../../../../../lib/firebase", () => ({ listenForScreenshotUpdates: () => () => undefined }));

afterEach(async () => {
  await signIn(null);
  document.body.innerHTML = "";
});

it("lets a like finish after it is removed", async () => {
  await signIn({ ...fixtures.userProfile, id: "00000000-0000-4000-8000-0000000000ff" });
  const harness = createHarness();
  const player = loadedPlayer(harness, makeJig([]));
  const page = mount(() => <Sidebar player={player} />);
  await click(find(page.container, `${component("JigPlaySidebarAction")} button`));
  flush();
  expect(player.jigLiked.get()).toBe(true);
  page.dispose();
  await harness.fail("jig.Like");
  expect(player.jigLiked.get()).toBe(false);
});

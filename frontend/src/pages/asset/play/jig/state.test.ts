import { afterEach, expect, it } from "vitest";
import { createJigPlayerState, withPlayersName } from "./state";
import { createHarness, JIG_ID, moduleId, OPTIONS } from "./testing";

afterEach(() => {
  window.location.hash = "";
  document.body.innerHTML = "";
});

it("opens the first module, or none while the URL names one", () => {
  const { env } = createHarness();
  expect(createJigPlayerState(JIG_ID, null, OPTIONS, env).activeModule.get()).toBe(0);
  expect(createJigPlayerState(JIG_ID, moduleId(1), OPTIONS, env).activeModule.get()).toBeNull();
});

it("takes the player's name from the options, else from the hash", () => {
  window.location.hash = "#players_name=Dana%20B";
  expect(withPlayersName(OPTIONS).players_name).toBe("Dana B");
  const named = withPlayersName({ ...OPTIONS, players_name: "Noa" });
  expect(createJigPlayerState(JIG_ID, null, named, createHarness().env).playersName).toBe("Noa");
});

it("takes a malformed name in the hash as none", () => {
  window.location.hash = "#players_name=%E0%A4%A";
  expect(withPlayersName(OPTIONS).players_name).toBeNull();
});

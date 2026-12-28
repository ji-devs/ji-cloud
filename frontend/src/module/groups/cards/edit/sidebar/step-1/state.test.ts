import { expect, it } from "vitest";
import type { CardsMode } from "../../../../../../contract/index";
import { createTestBase } from "../../testing";
import { createSidebarState } from "../state";
import { createStep1 } from "./state";

function firstTab(mode: CardsMode) {
  const { base } = createTestBase({ mode }, () => undefined);
  const [tab] = createStep1(createSidebarState({ base, SidebarSettings: () => null, hasFeedback: false, scored: false })).tabs;
  return tab;
}

it("an uploaded word is cut at 30 characters in either list, and only Riddles has sentences", () => {
  expect(firstTab("Duplicate")).toMatchObject({ kind: "text", list: { opts: { charLimit: 30, maxRows: 14 } } });
  expect(firstTab("Translate")).toMatchObject({ kind: "dual-list", list: { opts: { charLimit: 30, hasSentences: false, cellRows: 1 } } });
  expect(firstTab("Riddles")).toMatchObject({ kind: "dual-list", list: { opts: { hasSentences: true, cellRows: 2 } } });
});

// R2 fields (build-utils/gen-client-meta.mjs): non-Option fields that the backend leaves out when they hold their
// serde default. The fixtures come from the Rust fixtures test (generated, checked with `satisfies`).
import { describe, expect, it } from "vitest";
import { cardsBaseContentToWire, dragDropContentToWire, jigPlaySessionToWire, omitWireDefaults } from "./adapters";
import { r2Fields } from "./client-meta";
import {
  omitCardsBaseContentAbsent,
  omitCardsBaseContentPresent,
  omitDragDropContentAbsent,
  omitDragDropContentPresent,
  omitJigCodesJigPlaySessionAbsent,
  omitJigCodesJigPlaySessionPresent,
  r2CategoryLeaf,
  r2CategoryWithChildren,
  r2SessionRegisterNeedsVerification,
  r2SessionRegisterVerified,
  r2UserProfileListsEmpty,
  r2UserProfileListsFull,
} from "./generated/fixtures";
import type { CardsBaseContent, DragDropContent, JigPlaySession } from "./generated/types";

const LISTS = ["circles", "scopes", "persona", "subjects", "age_ranges", "affiliations"] as const;

describe("the R2 fixtures: the key is absent in the default form and present otherwise", () => {
  it("UserProfile lists", () => {
    for (const key of LISTS) {
      expect(key in r2UserProfileListsEmpty, key).toBe(false);
      expect(key in r2UserProfileListsFull, key).toBe(true);
    }
  });

  it("Category children", () => {
    expect("children" in r2CategoryLeaf).toBe(false);
    expect(r2CategoryWithChildren.children).toHaveLength(1);
  });

  it("CreateSessionResponse::Register needs_email_verification (false is left out)", () => {
    expect("needs_email_verification" in r2SessionRegisterVerified.register).toBe(false);
    expect(r2SessionRegisterNeedsVerification.register.needs_email_verification).toBe(true);
  });

  it("DragDropContent item_targets", () => {
    expect("item_targets" in omitDragDropContentAbsent).toBe(false);
    expect(omitDragDropContentPresent.item_targets).toHaveLength(1);
  });

  it("CardsBaseContent question_ids and JigPlaySession deal", () => {
    expect("question_ids" in omitCardsBaseContentAbsent).toBe(false);
    expect(omitCardsBaseContentPresent.question_ids).toHaveLength(1);
    expect("deal" in omitJigCodesJigPlaySessionAbsent).toBe(false);
    expect(omitJigCodesJigPlaySessionPresent.deal).toHaveLength(1);
  });

  it("the derived table lists exactly the eleven R2 fields, three of them in a request", () => {
    expect(Object.keys(r2Fields)).toHaveLength(11);
    expect(Object.values(r2Fields).filter((f) => f.inRequests).map((f) => `${f.type}.${f.field}`)).toEqual([
      "CardsBaseContent.question_ids",
      "DragDropContent.item_targets",
      "JigPlaySession.deal",
    ]);
    expect(r2Fields["CreateSessionResponse.needs_email_verification"]?.default).toBe(false);
  });
});

describe("the drag-drop write path omits item_targets when it is empty, as Vec::is_empty did", () => {
  const withTargets: DragDropContent = omitDragDropContentPresent;

  it("an empty list is left out", () => {
    const wire = dragDropContentToWire({ ...withTargets, item_targets: [] });
    expect("item_targets" in wire).toBe(false);
    expect(JSON.stringify(wire)).toBe(JSON.stringify(omitDragDropContentAbsent));
  });

  it("a non-empty list is kept, and the value is not copied", () => {
    expect(dragDropContentToWire(withTargets)).toBe(withTargets);
    expect(JSON.stringify(dragDropContentToWire(withTargets))).toBe(JSON.stringify(omitDragDropContentPresent));
  });

  it("a body read without the key and sent back unchanged equals the input", () => {
    const read: DragDropContent = JSON.parse(JSON.stringify(omitDragDropContentAbsent));
    expect(dragDropContentToWire(read)).toEqual(omitDragDropContentAbsent);
    expect("item_targets" in dragDropContentToWire(read)).toBe(false);
  });

  it("types that are not in a request are returned unchanged", () => {
    const leaf = { ...r2CategoryLeaf, children: [] };
    expect(omitWireDefaults("Category", leaf)).toBe(leaf);
  });
});

describe("the card games and play session write paths omit question_ids and deal when empty", () => {
  it("cardsBaseContentToWire", () => {
    const content: CardsBaseContent = omitCardsBaseContentPresent;
    expect(cardsBaseContentToWire(content)).toBe(content);
    expect(JSON.stringify(cardsBaseContentToWire({ ...content, question_ids: [] }))).toBe(JSON.stringify(omitCardsBaseContentAbsent));
  });

  it("jigPlaySessionToWire leaves out deal only: seed is an Option, its absence is the caller's", () => {
    const session: JigPlaySession = omitJigCodesJigPlaySessionPresent;
    expect(jigPlaySessionToWire(session)).toBe(session);
    const { seed: _seed, ...unseeded } = session;
    expect(JSON.parse(JSON.stringify(jigPlaySessionToWire({ ...unseeded, deal: [] })))).toEqual(omitJigCodesJigPlaySessionAbsent);
  });
});

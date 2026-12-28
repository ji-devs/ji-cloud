import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PlanTier } from "../contract/index";
import { setLimits } from "./limits";
import * as paywall from "./paywall";
import { getPlanTier } from "./user";

vi.mock("./user", () => ({ getPlanTier: vi.fn() }));

const TIERS: readonly PlanTier[] = ["Free", "Basic", "Pro"];
/** The answer for Free, Basic and Pro. */
const answers = <T>(check: () => T): T[] =>
  TIERS.map((tier) => {
    vi.mocked(getPlanTier).mockReturnValue(tier);
    return check();
  });

describe("plan checks (paywall/checks.rs)", () => {
  beforeEach(() => vi.mocked(getPlanTier).mockReset());

  it("JIGs, created or published, up to the limit without Pro", async () => {
    setLimits({ jigsWithoutPro: 4 });
    for (const check of [paywall.canCreateJig, paywall.canPublishJig]) {
      expect(await Promise.all(answers(() => check(3)))).toEqual([true, true, true]);
      expect(await Promise.all(answers(() => check(4)))).toEqual([false, false, true]);
    }
  });

  it("resources: none on Free, up to the limit on Basic", async () => {
    setLimits({ resourcesOnBasic: 4 });
    expect(await Promise.all(answers(() => paywall.canCreateResource(0)))).toEqual([false, true, true]);
    expect(await Promise.all(answers(() => paywall.canCreateResource(4)))).toEqual([false, false, true]);
  });

  it("what any paid plan may do", () => {
    for (const check of [paywall.canCreatePlaylist, paywall.canShareAsset, paywall.canPrint, paywall.canCreateCircle, paywall.canCreateCodes]) {
      expect(answers(check)).toEqual([false, true, true]);
    }
  });

  it("classes need Pro", () => {
    expect(answers(paywall.canCreateClasses)).toEqual([false, false, true]);
  });

  it("premium assets need a paid plan, premium images and themes need Pro", () => {
    for (const check of [paywall.canPlayJig, paywall.canPlayCourse, (premium: boolean) => paywall.canPlayAsset("playlist", premium)]) {
      expect(answers(() => check(true))).toEqual([false, true, true]);
      expect(answers(() => check(false))).toEqual([true, true, true]);
    }
    for (const check of [paywall.canUseImage, paywall.canUseTheme]) {
      expect(answers(() => check(true))).toEqual([false, false, true]);
      expect(answers(() => check(false))).toEqual([true, true, true]);
    }
  });
});

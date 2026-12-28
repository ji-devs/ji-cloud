// What each plan may do (frontend/apps/crates/utils/src/paywall/checks.rs). The dialogs are ui/paywall-dialog.
//
// Owns: the plan checks, each on the signed-in user's tier now (getPlanTier; signed out is Free).
// Consumers: lib/asset (create), the galleries, the player, image and theme pickers, share, print, circles, codes.
// Cases: paywall.test.ts.
import type { AssetType, PlanTier } from "../contract/index";
import { askLimit } from "./limits";
import { getPlanTier } from "./user";

const isPaid = (tier: PlanTier): boolean => tier === "Pro" || tier === "Basic";

export async function canCreateJig(totalExisting: number): Promise<boolean> {
  return getPlanTier() === "Pro" || totalExisting < (await askLimit("jigsWithoutPro"));
}

/** Legacy behavior: the published count has the same limit as the created one (checks.rs:10-12, PB-Q-user-account-53). */
export function canPublishJig(publishedCount: number): Promise<boolean> {
  return canCreateJig(publishedCount);
}

export function canCreatePlaylist(): boolean {
  return isPaid(getPlanTier());
}

export async function canCreateResource(totalExisting: number): Promise<boolean> {
  const tier = getPlanTier();
  return tier === "Pro" || (tier === "Basic" && totalExisting < (await askLimit("resourcesOnBasic")));
}

export function canPlayJig(isPremium: boolean): boolean {
  return isPaid(getPlanTier()) || !isPremium;
}

export function canPlayCourse(isPremium: boolean): boolean {
  return isPaid(getPlanTier()) || !isPremium;
}

/** Every asset type has the same rule (checks.rs:73-80). */
export function canPlayAsset(_assetType: AssetType, isPremium: boolean): boolean {
  return isPaid(getPlanTier()) || !isPremium;
}

export function canShareAsset(): boolean {
  return isPaid(getPlanTier());
}

export function canPrint(): boolean {
  return isPaid(getPlanTier());
}

export function canUseImage(isPremium: boolean): boolean {
  return getPlanTier() === "Pro" || !isPremium;
}

export function canUseTheme(isPremium: boolean): boolean {
  return getPlanTier() === "Pro" || !isPremium;
}

export function canCreateCircle(): boolean {
  return isPaid(getPlanTier());
}

export function canCreateCodes(): boolean {
  return isPaid(getPlanTier());
}

/** The classes of ClassMate are part of the Pro plan, which includes schools (checks.rs:113-116). */
export function canCreateClasses(): boolean {
  return getPlanTier() === "Pro";
}

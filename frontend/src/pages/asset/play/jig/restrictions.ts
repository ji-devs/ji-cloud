// How many JIGs a person without a paid plan can play: the counters in localStorage and their limits.
//
// External contract: the two keys and their formats (contract/wire/storage). Consumers: jig/actions.
// Cases: restrictions.test.ts.
import {
  decodePlayedWithoutLoginCount,
  encodePlayedDay,
  encodePlayedWithoutLoginCount,
  freePlaysToday,
  playedDayToday,
  STORAGE_KEY_PLAYED_TODAY_FREE,
  STORAGE_KEY_PLAYED_WITHOUT_LOGIN_COUNT,
} from "../../../../contract/index";
import { rethrowIfCrash, unwrapOkJi } from "../../../../lib/crash";
import { getLocalStorage } from "../../../../lib/storage";
import { getPlanTier, getUser, isUserSet } from "../../../../lib/user";
import { logInfo } from "./log";
import { orCrash } from "./storage-crash";

export const PLAYED_WITHOUT_LOGIN_ALLOWED = 2;
export const PLAYED_FREE_ACCOUNT_ALLOWED_DAILY = 5;

/** The paywall dialog shows each line on its own, the empty first and last ones included. */
export const STR_FREE_ACCOUNT_LIMIT = `
    Looking to play more than ${PLAYED_FREE_ACCOUNT_ALLOWED_DAILY} JIGs in one day?
    Upgrade now for UNLIMITED daily JIG plays.
`;

export type Restricted = "NoAccountLimit" | "FreeAccountLimit";

/** For a signed-in user on the free plan the count of the server replaces the stored one. */
export function initDailyPlayCount(): void {
  if (!isUserSet() || getPlanTier() !== "Free") return;
  const user = getUser();
  if (user !== null) setFreePlayedToday(user.daily_jig_play_count);
}

export function playRestricted(): Restricted | undefined {
  const userSet = isUserSet();
  logInfo(`play_restricted: is_user_set=${userSet}`);
  if (userSet) {
    const isFree = getPlanTier() === "Free";
    // The count is read for a paid plan too: a corrupt value crashes there as well.
    const count = getFreePlayedToday();
    logInfo(`play_restricted: is_free=${isFree}, free_count=${count}, limit=${PLAYED_FREE_ACCOUNT_ALLOWED_DAILY}`);
    return isFree && count >= PLAYED_FREE_ACCOUNT_ALLOWED_DAILY ? "FreeAccountLimit" : undefined;
  }
  const count = getPlayedWithoutLogin();
  logInfo(`play_restricted: no_login_count=${count}, limit=${PLAYED_WITHOUT_LOGIN_ALLOWED}`);
  return count >= PLAYED_WITHOUT_LOGIN_ALLOWED ? "NoAccountLimit" : undefined;
}

/**
 * Counts one play.
 * Legacy behavior: it counts also when the player has no quota or plays as a student, and at the first Start of a
 * module, not when the JIG opens (frontend/apps/crates/entry/asset/play/src/jig/actions.rs:584-586,
 * PB-Q-asset-play-19).
 */
export function increasePlayedCount(): void {
  if (!isUserSet()) setPlayedWithoutLogin(getPlayedWithoutLogin() + 1);
  else if (getPlanTier() === "Free") setFreePlayedToday(getFreePlayedToday() + 1);
}

// Legacy behavior: a corrupt stored value crashes the player
// (frontend/apps/crates/entry/asset/play/src/jig/restrictions.rs:90,112, PB-Q-asset-play-34).
function getPlayedWithoutLogin(): number {
  return orCrash(() => decodePlayedWithoutLoginCount(read(STORAGE_KEY_PLAYED_WITHOUT_LOGIN_COUNT)));
}

function setPlayedWithoutLogin(count: number): void {
  write(STORAGE_KEY_PLAYED_WITHOUT_LOGIN_COUNT, encodePlayedWithoutLoginCount(count));
}

function getFreePlayedToday(): number {
  return orCrash(() => freePlaysToday(read(STORAGE_KEY_PLAYED_TODAY_FREE), playedDayToday(new Date())));
}

function setFreePlayedToday(count: number): void {
  write(STORAGE_KEY_PLAYED_TODAY_FREE, encodePlayedDay({ day: playedDayToday(new Date()), count }));
}

function read(key: string): string | null {
  return unwrapOkJi(getLocalStorage()).getItem(key);
}

/** A full or blocked storage is ignored. */
function write(key: string, value: string): void {
  const storage = unwrapOkJi(getLocalStorage());
  try {
    storage.setItem(key, value);
  } catch (error) {
    rethrowIfCrash(error);
  }
}

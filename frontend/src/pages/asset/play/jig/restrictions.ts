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
import { askLimit } from "../../../../lib/limits";
import { getLocalStorage } from "../../../../lib/storage";
import { getPlanTier, getUser, isUserSet } from "../../../../lib/user";
import { logInfo } from "./log";
import { readOr } from "./storage-value";

/** The paywall dialog shows each line on its own, the empty first and last ones included. */
export const STR_FREE_ACCOUNT_LIMIT = `
    Looking to play more JIGs today?
    Upgrade now for UNLIMITED daily JIG plays.
`;

export type Restricted = "NoAccountLimit" | "FreeAccountLimit";

/** For a signed-in user on the free plan the count of the server replaces the stored one. */
export function initDailyPlayCount(): void {
  if (!isUserSet() || getPlanTier() !== "Free") return;
  const user = getUser();
  if (user !== null) setFreePlayedToday(user.daily_jig_play_count);
}

export async function playRestricted(): Promise<Restricted | undefined> {
  const userSet = isUserSet();
  logInfo(`play_restricted: is_user_set=${userSet}`);
  if (userSet) {
    const isFree = getPlanTier() === "Free";
    if (!isFree) return undefined;
    const count = getFreePlayedToday();
    const most = await askLimit("playsPerDayOnFree");
    logInfo(`play_restricted: free_count=${count}, limit=${most}`);
    return count >= most ? "FreeAccountLimit" : undefined;
  }
  const count = getPlayedWithoutLogin();
  const most = await askLimit("playsWithoutAccount");
  logInfo(`play_restricted: no_login_count=${count}, limit=${most}`);
  return count >= most ? "NoAccountLimit" : undefined;
}

/** Counts one play, at the first Start of a module. Only for a player with a quota that is no student's. */
export function increasePlayedCount(): void {
  if (!isUserSet()) setPlayedWithoutLogin(getPlayedWithoutLogin() + 1);
  else if (getPlanTier() === "Free") setFreePlayedToday(getFreePlayedToday() + 1);
}

// A stored value that cannot be read counts as no plays.
function getPlayedWithoutLogin(): number {
  return readOr(() => decodePlayedWithoutLoginCount(read(STORAGE_KEY_PLAYED_WITHOUT_LOGIN_COUNT)), 0);
}

function setPlayedWithoutLogin(count: number): void {
  write(STORAGE_KEY_PLAYED_WITHOUT_LOGIN_COUNT, encodePlayedWithoutLoginCount(count));
}

function getFreePlayedToday(): number {
  return readOr(() => freePlaysToday(read(STORAGE_KEY_PLAYED_TODAY_FREE), playedDayToday(new Date())), 0);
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

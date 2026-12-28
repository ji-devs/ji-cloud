import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fixtures, playedDayToday, type UserProfile } from "../../../../contract/index";
import { setLimits } from "../../../../lib/limits";
import { increasePlayedCount, initDailyPlayCount, playRestricted, STR_FREE_ACCOUNT_LIMIT } from "./restrictions";
import { signIn } from "./testing";

const WITHOUT_LOGIN = "PLAYED_WITHOUT_LOGIN_COUNT";
const TODAY_FREE = "PLAYED_TODAY_FREE";
const today = (): string => playedDayToday(new Date());

const freeUser: UserProfile = { ...fixtures.userProfile };

beforeEach(async () => {
  localStorage.clear();
  setLimits({ playsWithoutAccount: 2, playsPerDayOnFree: 5 });
  await signIn(null);
});
afterEach(() => {
  document.body.innerHTML = "";
});

it("stops a person without an account after the plays that the limit allows", async () => {
  expect(await playRestricted()).toBeUndefined();
  increasePlayedCount();
  expect(await playRestricted()).toBeUndefined();
  increasePlayedCount();
  expect(localStorage.getItem(WITHOUT_LOGIN)).toBe("2");
  expect(await playRestricted()).toBe("NoAccountLimit");
});

it("stops a free account after the plays of a day that the limit allows, counting from the server's number", async () => {
  await signIn({ ...freeUser, daily_jig_play_count: 4 });
  localStorage.setItem(TODAY_FREE, JSON.stringify({ day: today(), count: 1 }));
  initDailyPlayCount();
  expect(localStorage.getItem(TODAY_FREE)).toBe(`{"day":"${today()}","count":4}`);
  expect(await playRestricted()).toBeUndefined();
  increasePlayedCount();
  expect(await playRestricted()).toBe("FreeAccountLimit");
  expect(localStorage.getItem(WITHOUT_LOGIN)).toBeNull();
});

it("forgets the plays of another day", async () => {
  await signIn(freeUser);
  localStorage.setItem(TODAY_FREE, '{"day":"2020-01-01","count":9}');
  expect(await playRestricted()).toBeUndefined();
});

it("writes nothing for a person without an account at the start", () => {
  initDailyPlayCount();
  expect(localStorage.length).toBe(0);
});

it("takes a count that cannot be read as none", async () => {
  localStorage.setItem(WITHOUT_LOGIN, "two");
  expect(await playRestricted()).toBeUndefined();
  await signIn(freeUser);
  localStorage.setItem(TODAY_FREE, "{}");
  expect(await playRestricted()).toBeUndefined();
});

it("the dialog shows the empty first and last line", () => {
  expect(STR_FREE_ACCOUNT_LIMIT.split("\n").map((line) => line.trim())).toEqual([
    "",
    "Looking to play more JIGs today?",
    "Upgrade now for UNLIMITED daily JIG plays.",
    "",
  ]);
});

it("logs what it decides by", async () => {
  const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
  await playRestricted();
  await signIn(freeUser);
  await playRestricted();
  expect(info.mock.calls.flat()).toEqual([
    "play_restricted: is_user_set=false",
    "play_restricted: no_login_count=0, limit=2",
    "play_restricted: is_user_set=true",
    "play_restricted: free_count=0, limit=5",
  ]);
  info.mockRestore();
});

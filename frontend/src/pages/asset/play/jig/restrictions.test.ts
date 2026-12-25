import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fixtures, playedDayToday, type UserProfile } from "../../../../contract/index";
import { increasePlayedCount, initDailyPlayCount, playRestricted, STR_FREE_ACCOUNT_LIMIT } from "./restrictions";
import { signIn } from "./testing";

const WITHOUT_LOGIN = "PLAYED_WITHOUT_LOGIN_COUNT";
const TODAY_FREE = "PLAYED_TODAY_FREE";
const today = (): string => playedDayToday(new Date());

const freeUser: UserProfile = { ...fixtures.userProfile };

beforeEach(async () => {
  localStorage.clear();
  await signIn(null);
});
afterEach(() => {
  document.body.innerHTML = "";
});

it("stops a person without an account after 2 plays", () => {
  expect(playRestricted()).toBeUndefined();
  increasePlayedCount();
  expect(playRestricted()).toBeUndefined();
  increasePlayedCount();
  expect(localStorage.getItem(WITHOUT_LOGIN)).toBe("2");
  expect(playRestricted()).toBe("NoAccountLimit");
});

it("stops a free account after 5 plays a day, counting from the server's number", async () => {
  await signIn({ ...freeUser, daily_jig_play_count: 4 });
  localStorage.setItem(TODAY_FREE, JSON.stringify({ day: today(), count: 1 }));
  initDailyPlayCount();
  expect(localStorage.getItem(TODAY_FREE)).toBe(`{"day":"${today()}","count":4}`);
  expect(playRestricted()).toBeUndefined();
  increasePlayedCount();
  expect(playRestricted()).toBe("FreeAccountLimit");
  expect(localStorage.getItem(WITHOUT_LOGIN)).toBeNull();
});

it("forgets the plays of another day", async () => {
  await signIn(freeUser);
  localStorage.setItem(TODAY_FREE, '{"day":"2020-01-01","count":9}');
  expect(playRestricted()).toBeUndefined();
});

it("writes nothing for a person without an account at the start", () => {
  initDailyPlayCount();
  expect(localStorage.length).toBe(0);
});

it("takes a count that cannot be read as none", async () => {
  localStorage.setItem(WITHOUT_LOGIN, "two");
  expect(playRestricted()).toBeUndefined();
  await signIn(freeUser);
  localStorage.setItem(TODAY_FREE, "{}");
  expect(playRestricted()).toBeUndefined();
});

it("names the limit in the dialog, which shows the empty first and last line", () => {
  expect(STR_FREE_ACCOUNT_LIMIT.split("\n").map((line) => line.trim())).toEqual([
    "",
    "Looking to play more than 5 JIGs in one day?",
    "Upgrade now for UNLIMITED daily JIG plays.",
    "",
  ]);
});

it("logs what it decides by", async () => {
  const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
  playRestricted();
  await signIn(freeUser);
  playRestricted();
  expect(info.mock.calls.flat()).toEqual([
    "play_restricted: is_user_set=false",
    "play_restricted: no_login_count=0, limit=2",
    "play_restricted: is_user_set=true",
    "play_restricted: is_free=true, free_count=0, limit=5",
  ]);
  info.mockRestore();
});

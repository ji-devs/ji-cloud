import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { yearMonthDay } from "../../../lib/date-formatters";
import { get, mount, unmountAll } from "../../../ui/overlay/testing";
import { CODE, JIG_ID, makeCode, makeJig, settle, textOf, type FakeClient } from "../testing";
import { JigCodes } from "./jig-codes";

const fake = vi.hoisted((): FakeClient => ({ calls: [], answers: {} }));
const mock = vi.hoisted(() => ({ goTo: vi.fn(), toast: vi.fn() }));
vi.mock("../../../lib/async-loader", async () => (await import("../testing")).loaderOf(fake));
vi.mock("../../../lib/routes", async (original) => ({ ...(await original<object>()), goTo: mock.goTo }));
vi.mock("../../../ui/asset-card/asset-card", () => ({ AssetCard: () => <i>card</i> }));
vi.mock("../../../ui/toasts/toasts", () => ({
  toastOnErr: (answer: { ok: boolean }) => {
    if (!answer.ok) mock.toast();
    return answer;
  },
}));

const SESSIONS = { Classroom: { Codes: { JigCodeSession: [JIG_ID, CODE] } } };
const rows = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[data-slot="code"]')];
const input = (): HTMLInputElement => get("input", HTMLInputElement);
/** A real click on the icon button: the write is flushed before the click has left the row. */
function press(title: string): boolean {
  const button = get(`[title="${title}"] button`, HTMLElement);
  const isFollowed = button.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, composed: true }));
  flush();
  return isFollowed;
}
function type(value: string): void {
  input().value = value;
  input().dispatchEvent(new Event("input", { bubbles: true }));
  flush();
}
const updates = (): unknown[] => fake.calls.filter(([key]) => key === "jig.codes.Update");

beforeEach(async () => {
  vi.clearAllMocks();
  fake.calls.length = 0;
  fake.answers = { "jig.codes.JigCodeList": { codes: [makeCode()] }, "jig.GetLive": makeJig(), "jig.codes.Update": null };
  mount(() => <JigCodes jigId={JIG_ID} />);
  await settle();
});
afterEach(unmountAll);

it("lists the codes of the JIG below its card", () => {
  expect(fake.calls).toEqual([["jig.codes.JigCodeList", {}, { jigId: JIG_ID }], ["jig.GetLive", { jig_id: JIG_ID }]]);
  expect(textOf(document.querySelector("i"))).toBe("card");
  const [row] = rows();
  expect(row?.getAttribute("href")).toBe(`/classroom/codes/${JIG_ID}/000123/sessions`);
  expect([...(row?.children ?? [])].map(textOf)).toEqual(["", "000123", yearMonthDay("2024-02-03T12:00:00Z"), "", ""]);
  expect(row?.children[3]?.getAttribute("title")).toBe("Left to right");
  expect(input().value).toBe("Class A");
  expect(input().readOnly).toBe(true);
});

it("opens the sessions by a click on the row, except while the name is edited (PB-Q-classroom-08)", () => {
  rows()[0]?.click();
  expect(mock.goTo.mock.calls).toEqual([[SESSIONS]]);
  expect(press("Edit")).toBe(false);
  expect(input().readOnly).toBe(false);
  expect(document.activeElement).toBe(input());
  rows()[0]?.click();
  expect(mock.goTo).toHaveBeenCalledTimes(1);
});

it("saves the new name without following the row, and keeps it when the request fails (PB-Q-classroom-07)", async () => {
  delete fake.answers["jig.codes.Update"];
  press("Edit");
  type("Class B");
  expect(press("Save")).toBe(false);
  await settle();
  expect(updates()).toEqual([["jig.codes.Update", { jig_code: CODE }, { name: "Class B", settings: null }]]);
  expect(mock.toast).toHaveBeenCalledTimes(1);
  expect(mock.goTo).not.toHaveBeenCalled();
  expect([input().value, input().readOnly]).toEqual(["Class B", true]);
  expect(document.activeElement).not.toBe(input());
});

it("goes back to the last saved name on Cancel", () => {
  press("Edit");
  type("Class B");
  press("Save");
  press("Edit");
  type("Class C");
  press("Cancel");
  expect([input().value, input().readOnly]).toEqual(["Class B", true]);
  expect(updates()).toHaveLength(1);
});

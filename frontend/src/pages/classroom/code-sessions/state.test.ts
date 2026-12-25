import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PanicError } from "../../../contract/index";
import { PANIC_MESSAGE_HTML } from "../../../lib/crash";
import { CODE, JIG_ID, makeCode, makeJig, settle, type FakeClient } from "../testing";
import { createCodeSessionsState, exportSessions, loadData, showQrCode, type CodeSessionsState } from "./state";

const fake = vi.hoisted((): FakeClient => ({ calls: [], answers: {} }));
vi.mock("../../../lib/async-loader", async () => (await import("../testing")).loaderOf(fake));

beforeEach(() => {
  URL.createObjectURL = () => "blob:1";
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  fake.answers = { "jig.codes.GetJigCode": makeCode(), "jig.GetLive": makeJig([]), "jig.codes.JigCodeSessions": { sessions: [] } };
});
afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

/** Clicks while one request has no answer yet, then answers it. */
async function clickBefore(pending: string, click: (state: CodeSessionsState) => void): Promise<CodeSessionsState> {
  let answer: (value: object) => void = () => undefined;
  const value = fake.answers[pending];
  fake.answers[pending] = () => new Promise((resolve) => (answer = resolve));
  const state = createCodeSessionsState(JIG_ID, CODE);
  loadData(state);
  await settle();
  click(state);
  document.body.innerHTML = "";
  answer({ ok: true, value });
  await settle();
  return state;
}

it.each([
  ["QR code", showQrCode, "jig.GetLive", "jig"],
  ["Export", exportSessions, "jig.GetLive", "jig"],
  ["Export", exportSessions, "jig.codes.GetJigCode", "codeResponse"],
] as const)("%s crashes before the JIG or code has loaded, and what arrives then is a second crash (PB-Q-classroom-37)", async (_label, act, pending, field) => {
  const state = await clickBefore(pending, (current) => expect(() => act(current)).toThrow(PanicError));
  expect(document.body.innerHTML).toBe(PANIC_MESSAGE_HTML);
  expect(state[field].get()).toBeNull();
});

it("the QR code before its code has loaded does nothing, and the code still arrives (PB-Q-classroom-11)", async () => {
  const state = await clickBefore("jig.codes.GetJigCode", showQrCode);
  expect(document.body.innerHTML).toBe("");
  expect(state.codeResponse.get()?.name).toBe("Class A");
});

// What a refusal means, and the files that are sent as they are. The other requests are pinned by the page's tests.
import { beforeEach, expect, it, vi } from "vitest";
import { fakeApi, id, type FakeApi } from "../testing";
import { createJig, libraryPictures, myJigs, saveJig, uploadPicture, uploadRecording } from "./api";

let api: FakeApi;
beforeEach(() => {
  api = fakeApi();
});

it.each([
  [401, "Wrong"],
  [404, "Wrong"],
  [402, "AskTeacher"],
  [403, "ModuleOff"],
  [423, "StudentWait"],
  [429, "NetworkWait"],
  [413, "Failed"],
  [500, "Failed"],
])("takes %i as %s", async (status, error) => {
  api.replies = { "GET /v1/kids/jigs": [status, {}] };
  expect(await myJigs()).toEqual({ ok: false, error });
});

it("takes no connection as Failed", async () => {
  api.replies = { "GET /v1/kids/jigs": new TypeError("offline") };
  expect(await myJigs()).toEqual({ ok: false, error: "Failed" });
});

it("sends what the studio asks for", async () => {
  const body = { title: "My animals", body: { memoryGame: { content: null } } } satisfies Parameters<typeof createJig>[0];
  const picture = { id: id(1), lib: "User", kind: "PngImage" };
  api.replies = {
    "POST /v1/kids/jigs": [201, { id: id(30) }],
    [`PUT /v1/kids/jigs/${id(30)}`]: [204],
    "GET /v1/kids/pictures/library?q=a%20cat&page=1": [200, { pictures: [picture], pages: 2 }],
    "GET /v1/kids/pictures/library?q=a+cat&page=1": [200, { pictures: [picture], pages: 2 }],
  };
  expect(await createJig(body)).toEqual({ ok: true, value: id(30) });
  expect(await saveJig(id(30), body)).toEqual({ ok: true, value: null });
  expect(await libraryPictures("a cat", 1)).toEqual({ ok: true, value: { pictures: [picture], pages: 2 } });
  expect(api.sent.map((one) => one.body)).toEqual([body, body, undefined]);
});

const FILE = new Blob(["x"], { type: "image/png" });
const AUDIO = { id: id(2), lib: "User" };

it("uploads a file as it is, with the student's cookie and nothing else", async () => {
  const send = vi.fn((_url: string, _init: RequestInit) => Promise.resolve(new Response(JSON.stringify(AUDIO), { status: 201 })));
  vi.stubGlobal("fetch", send);
  expect(await uploadRecording(FILE)).toEqual({ ok: true, value: AUDIO });
  expect(send.mock.calls[0]?.[0]).toMatch(/\/v1\/kids\/recordings$/);
  expect(send.mock.calls[0]?.[1]).toEqual({ method: "POST", credentials: "include", body: FILE });
});

it.each([
  [201, JSON.stringify({ id: 1 }), "Failed"],
  [201, "no json", "Failed"],
  [200, JSON.stringify(AUDIO), "Failed"],
  [401, "", "Wrong"],
  [404, "", "Failed"],
  [400, "", "NotUsable"],
  [413, "", "NotUsable"],
  [422, "", "NotUsable"],
])("refuses an upload answered with %i %s as %s", async (status, text, error) => {
  vi.stubGlobal("fetch", () => Promise.resolve(new Response(text, { status })));
  expect(await uploadPicture(FILE)).toEqual({ ok: false, error });
});

it("takes an upload without a connection as Failed", async () => {
  vi.stubGlobal("fetch", () => Promise.reject(new TypeError("offline")));
  expect(await uploadPicture(FILE)).toEqual({ ok: false, error: "Failed" });
});

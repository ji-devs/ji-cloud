// What a family link opens.
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it } from "vitest";
import type { FamilyJig } from "../../../contract/index";
import { mount, unmountAll } from "../../../ui/overlay/testing";
import { button, fakeApi, find, hasButton, id, press, queryAll, settle, stubKidsBrowser, textOf, type FakeApi } from "../testing";
import { FamilyPage } from "./family-page";

let api: FakeApi;
beforeEach(() => {
  stubKidsBrowser();
  api = fakeApi();
});
afterEach(unmountAll);

const LINK = "POST /v1/family";
const JIG: FamilyJig = { id: id(30), title: "My animals", firstName: "Noa", instructions: null, playUrl: `https://sandbox.jigzi.org/asset/play/jig/${id(30)}?sig=1#pass=P1` };

async function open(hash: string): Promise<void> {
  window.history.replaceState(null, "", `/kids/family${hash}`);
  mount(() => <FamilyPage />);
  await settle();
}
const texts = (): string[] => queryAll("main h1, main p:not([role])").map(({ textContent }) => textContent);

it("shows the JIG, and asks again before it plays", async () => {
  api.replies = { [LINK]: [[200, { ...JIG, instructions: { text: "Match them", audio: { id: id(40), lib: "User" } } }], [200, { ...JIG, playUrl: JIG.playUrl.replace("P1", "P2") }]] };
  await open(`#${id(9)}`);
  expect(texts()).toEqual(["Noa made a JIG for you", "My animals", "Match them"]);
  expect([hasButton("Listen"), hasButton("Read this aloud"), queryAll("iframe").length]).toEqual([true, false, 0]);
  press("Play");
  await settle();
  expect(find("iframe").getAttribute("src")).toMatch(/\?sig=1#pass=P2$/);
  expect(document.body.textContent).not.toContain("Preview mode");
  find('[data-slot="close"]').click();
  flush();
  expect(queryAll("iframe")).toHaveLength(0);
  expect(api.sent.map(({ to, body, credentials }) => [to, body, credentials])).toEqual(Array.from({ length: 2 }, () => [LINK, { token: id(9) }, "include"]));
  expect(window.location.hash).toBe(`#${id(9)}`);
});

it.each([
  [null, 2],
  [{ text: null, audio: null }, 2],
  [{ text: "", audio: null }, 3],
])("has no box without instructions, but one for an empty text (%#)", async (instructions, count) => {
  api.replies = { [LINK]: [200, { ...JIG, instructions }] };
  await open(`#${id(9)}`);
  expect([texts().length, hasButton("Listen")]).toEqual([count, false]);
});

it.each([
  ["", 0],
  ["#not-a-token", 0],
  [`#${id(9)}`, 1],
])("says that the link %s is closed", async (hash, requests) => {
  await open(hash);
  expect(texts()).toEqual(["This link isn’t open any more", "Ask for a new link from whoever sent it to you."]);
  expect([queryAll("button").length, queryAll("main img[alt='']").length, api.sent.length]).toEqual([0, 1, requests]);
});

it("shows that it is loading until the answer comes", async () => {
  api.replies = { [LINK]: [200, JIG] };
  window.history.replaceState(null, "", `/kids/family#${id(9)}`);
  mount(() => <FamilyPage />);
  expect([find("progress").getAttribute("aria-label"), texts()]).toEqual(["Loading", []]);
  await settle();
  expect(queryAll("progress")).toHaveLength(0);
});

it("tries again after a failure, and does not play then", async () => {
  api.replies = { [LINK]: [new TypeError("offline"), [500, {}], [200, JIG]] };
  await open(`#${id(9)}`);
  expect([textOf("h1"), queryAll("main img[alt='']").length]).toEqual(["That didn’t work", 0]);
  press("Try again");
  await settle();
  expect(textOf("h1")).toBe("That didn’t work");
  press("Try again");
  await settle();
  expect([textOf("h1"), queryAll("iframe").length, button("Play").disabled]).toEqual(["Noa made a JIG for you", 0, false]);
});

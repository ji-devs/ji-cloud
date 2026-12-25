import { beforeEach, expect, it, vi } from "vitest";

/** A page of its own: the pass lives as long as the module. */
async function openPage(address: string): Promise<typeof import("./jig-pass")> {
  vi.resetModules();
  window.history.replaceState({ old: true }, "", address);
  return import("./jig-pass");
}
const address = (): string => window.location.pathname + window.location.search + window.location.hash;

beforeEach(() => vi.restoreAllMocks());

it("takes the pass out of the address without a new history entry", async () => {
  const jigPass = await openPage("/asset/play/jig/x?is_student=true#pass=P1%20=");
  const entries = window.history.length;
  expect(jigPass.getJigPass()).toBeUndefined();
  jigPass.takeJigPass();
  expect(jigPass.getJigPass()).toBe("P1%20=");
  expect([address(), window.history.length, window.history.state]).toEqual(["/asset/play/jig/x?is_student=true", entries, null]);
});

it("leaves every other hash and adds nothing to a page's address without a pass", async () => {
  const jigPass = await openPage("/asset/play/jig/x#players_name=Noa&pass=P1");
  jigPass.takeJigPass();
  expect(jigPass.getJigPass()).toBeUndefined();
  expect(address()).toBe("/asset/play/jig/x#players_name=Noa&pass=P1");
  const url = new URL("http://a.test/m?x=1#h");
  jigPass.addJigPassTo(url);
  expect(url.href).toBe("http://a.test/m?x=1#h");
});

it("hands the pass on in the hash, for a student", async () => {
  const jigPass = await openPage("/p#pass=P1");
  jigPass.takeJigPass();
  const url = new URL("http://a.test/m?is_student=false&x=1");
  jigPass.addJigPassTo(url);
  expect(url.href).toBe("http://a.test/m?is_student=true&x=1#pass=P1");
});

it("keeps the first pass, also an empty one, and still cleans the address of a second", async () => {
  const jigPass = await openPage("/p#pass=");
  jigPass.takeJigPass();
  expect(jigPass.getJigPass()).toBe("");
  window.history.replaceState(null, "", "/p#pass=P2");
  jigPass.takeJigPass();
  expect(jigPass.getJigPass()).toBe("");
  expect(address()).toBe("/p");
});

it("ignores a history that refuses", async () => {
  const jigPass = await openPage("/p#pass=P1");
  vi.spyOn(window.history, "replaceState").mockImplementation(() => {
    throw new DOMException("too many calls", "SecurityError");
  });
  jigPass.takeJigPass();
  expect(jigPass.getJigPass()).toBe("P1");
});

it("reads the pass of a player's address, and puts one on another address", async () => {
  const jigPass = await openPage("/p");
  expect(jigPass.jigPassFromAddress("https://a.test/asset/play/jig/x?is_student=true#pass=P1%20=#pass=2")).toBe("P1%20=#pass=2");
  expect(jigPass.jigPassFromAddress("https://a.test/asset/play/jig/x")).toBeUndefined();
  const url = new URL("http://a.test/m?x=1");
  jigPass.addPassTo(url, "P1");
  expect(url.href).toBe("http://a.test/m?x=1&is_student=true#pass=P1");
});

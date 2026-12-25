import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Category, MetadataResponse } from "../contract/index";

const dates = { created_at: "", updated_at: null };
const category = (id: string, children?: Category[]): Category => ({ id, name: `Name ${id}`, user_scopes: [], ...dates, ...(children === undefined ? {} : { children }) });
const META: MetadataResponse = {
  image_styles: [{ id: "s", display_name: "Style", ...dates }],
  animation_styles: [],
  age_ranges: [{ id: "a", display_name: "Age", short_display_name: null, ...dates }],
  affiliations: [{ id: "f", display_name: "Affiliation", ...dates }],
  resource_types: [{ id: "r", display_name: "Type", ...dates }],
  subjects: [],
  image_tags: [{ index: 1, display_name: "Tag", ...dates }],
};
const CATEGORIES = [category("1", [category("2", [category("3")])]), category("4")];

let metadata: typeof import("./metadata");
let sent: string[] = [];
/** What each request gets; a test replaces it. */
let answer: (path: string) => Promise<Response>;
const good = (path: string): Response => Response.json(path === "/v1/metadata" ? META : { categories: CATEGORIES });
const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
beforeEach(async () => {
  vi.resetModules();
  sent = [];
  answer = (path) => Promise.resolve(good(path));
  vi.stubGlobal("fetch", (request: Request) => {
    const { pathname, search } = new URL(request.url);
    sent.push(`${request.method} ${pathname}${search}`);
    return answer(pathname);
  });
  metadata = await import("./metadata");
  return () => {
    vi.unstubAllGlobals();
    vi.doUnmock("./env");
    document.body.innerHTML = "";
  };
});

describe("metadata", () => {
  it("asks once for everything, both requests together, whoever asks and whenever", async () => {
    const both = Promise.all([metadata.getAgeRanges(), metadata.getCategoryLabelLookup()]);
    expect((await both)[0]).toEqual(META.age_ranges);
    expect(sent).toEqual(["GET /v1/metadata", "GET /v1/category?ids=&scope=Descendants"]);
    expect(await metadata.getImageStyles()).toEqual(META.image_styles);
    expect(await metadata.getAffiliations()).toEqual(META.affiliations);
    expect(await metadata.getResourceTypes()).toEqual(META.resource_types);
    expect(await metadata.getImageTags()).toEqual(META.image_tags);
    expect(sent).toHaveLength(2);
  });

  it("the label lookup covers the whole tree", async () => {
    expect([...(await metadata.getCategoryLabelLookup())]).toEqual([
      ["1", "Name 1"],
      ["2", "Name 2"],
      ["3", "Name 3"],
      ["4", "Name 4"],
    ]);
  });

  // Which request fails first; the other one is still open then.
  it.each([
    ["/v1/metadata", "good"],
    ["/v1/category", "good"],
    ["/v1/category", "bad"],
  ])("a failed %s crashes the load, the other answer (%s) panics once more, and nobody who asked gets an answer (PB-Q-_shared-chrome-16)", async (failing, other) => {
    const log = vi.spyOn(console, "error").mockReturnValue(undefined);
    let answerOther = (): void => undefined;
    answer = (path) =>
      path === failing
        ? Promise.resolve(new Response("nonsense", { status: 200 }))
        : new Promise((resolve) => {
            answerOther = () => resolve(other === "good" ? good(path) : new Response("nonsense", { status: 200 }));
          });
    const panics = (): unknown[] => log.mock.calls.map(([line]) => line as unknown).filter((line) => String(line).startsWith("panicked: "));
    const answered = vi.fn();
    void metadata.getAgeRanges().then(answered, answered);
    await vi.waitFor(() => expect(panics()).toHaveLength(1));
    expect(panics()[0]).not.toBe("panicked: RefCell already borrowed");
    expect(document.body.innerHTML).toBe("<panic-message></panic-message>");
    answerOther();
    await vi.waitFor(() => expect(panics()).toHaveLength(2));
    expect(panics()[1]).toBe("panicked: RefCell already borrowed");
    void metadata.getImageTags().then(answered, answered);
    await tick();
    expect(answered).not.toHaveBeenCalled();
    expect(panics()).toHaveLength(2);
    expect(sent).toHaveLength(2);
  });

  it("in trap mode both panics are uncaught errors and the page stays as it is", async () => {
    vi.doMock("./env", async (importOriginal) => ({ ...(await importOriginal<typeof import("./env")>()), PANIC_MODE: "trap" }));
    vi.resetModules();
    metadata = await import("./metadata");
    const reported = vi.fn();
    vi.stubGlobal("reportError", reported);
    document.body.innerHTML = "<main></main>";
    let answerCategories = (): void => undefined;
    answer = (path) =>
      path === "/v1/metadata" ? Promise.resolve(new Response("nonsense", { status: 200 })) : new Promise((resolve) => (answerCategories = () => resolve(good(path))));
    void metadata.getAgeRanges();
    await vi.waitFor(() => expect(reported).toHaveBeenCalledTimes(1));
    answerCategories();
    await vi.waitFor(() => expect(reported).toHaveBeenCalledTimes(2));
    await tick();
    expect(reported).toHaveBeenCalledTimes(2);
    expect(document.body.innerHTML).toBe("<main></main>");
  });
});

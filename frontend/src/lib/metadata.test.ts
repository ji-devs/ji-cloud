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

  it.each(["/v1/metadata", "/v1/category"])("asks again after a failed %s, for everyone who waits", async (failing) => {
    vi.useFakeTimers();
    answer = (path) => Promise.resolve(path === failing ? new Response("nonsense", { status: 500 }) : good(path));
    const answered = vi.fn();
    void metadata.getAgeRanges().then(answered);
    await vi.advanceTimersByTimeAsync(1_900);
    expect(sent).toHaveLength(2);
    answer = (path) => Promise.resolve(good(path));
    const later = metadata.getImageTags();
    await vi.advanceTimersByTimeAsync(200);
    expect(answered).toHaveBeenCalledExactlyOnceWith(META.age_ranges);
    expect(await later).toEqual(META.image_tags);
    expect(sent).toHaveLength(4);
    expect(document.body.innerHTML).toBe("");
    vi.useRealTimers();
  });
});

import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { EditableResource } from "../../../lib/editable-asset";
import { get, mount, stubBrowser } from "../../../ui/overlay/testing";
import { makeResource, METADATA } from "../curation/testing";
import { cleanUp, settle, startServer } from "../users/testing";
import { ResourceTypeLink } from "./resource-type-link";

beforeEach(() => {
  stubBrowser();
  startServer().answers = { "GET /v1/metadata": METADATA, "GET /v1/category": { categories: [] } };
});
afterEach(() => {
  cleanUp();
  vi.unstubAllGlobals();
});

it("links to the first content by the name of its type, and to nothing without content (PB-Q-admin-curation-41)", async () => {
  const [full, empty] = [makeResource(1, "Plan", ["https://example.test/a", "https://example.test/b"]), makeResource(2, "Empty", [])].map(EditableResource.fromResponse);
  if (full === undefined || empty === undefined) throw new Error("no resource");
  const links = [full, empty].map((resource) => get("a", HTMLAnchorElement, mount(() => <ResourceTypeLink resource={resource} />).container));
  await settle();
  expect(links.map((link) => [link.textContent, link.getAttribute("href"), link.target])).toEqual([
    ["Lesson plan", "https://example.test/a", "_BLANK"],
    ["", "undefined", "_BLANK"],
  ]);
});

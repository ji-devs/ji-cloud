import { afterEach, beforeEach, expect, it } from "vitest";
import { EditableResource } from "../../../lib/editable-asset";
import { mount, stubBrowser, unmountAll } from "../../../ui/overlay/testing";
import { makeResource, METADATA } from "../curation/testing";
import { ResourceTypeLink } from "./resource-type-link";

beforeEach(stubBrowser);
afterEach(unmountAll);

it("links to the first content by the name of its type, and has no link without content", () => {
  const links = [["https://example.test/a", "https://example.test/b"], []].map((contents) => {
    const resource = EditableResource.fromResponse(makeResource(1, "Plan", contents));
    return mount(() => <ResourceTypeLink resource={resource} types={METADATA.resource_types} />).container.querySelector("a");
  });
  expect(links.map((link) => [link?.textContent.trim(), link?.getAttribute("href")])).toEqual([["Lesson plan", "https://example.test/a"], [undefined, undefined]]);
});

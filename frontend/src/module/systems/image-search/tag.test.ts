import { expect, it } from "vitest";
import { IMAGE_TAGS, ImageTag, imageTagDisplayName, imageTagFromIndex } from "./tag";

it("numbers the tags as the backend does, in order, and names every one", () => {
  expect(IMAGE_TAGS).toEqual(Array.from({ length: 18 }, (_, index) => index));
  expect(IMAGE_TAGS.map(imageTagDisplayName)).toEqual([
    "Background Layer 1", 'Background Layer 2 (a.k.a. "Overlay")', "I Spy", "Multiple Choice", "Drag & Drop", "Video", "Navigation Button", "Table", "Map",
    "Boards", "Timeline", "Book", "Printables", "Photo Album", "Music", "Comix", "Wardrobe", "Stage",
  ]);
  expect(imageTagFromIndex(11)).toBe(ImageTag.Book);
  expect(imageTagFromIndex(18)).toBeUndefined();
  expect(imageTagFromIndex(-1)).toBeUndefined();
});

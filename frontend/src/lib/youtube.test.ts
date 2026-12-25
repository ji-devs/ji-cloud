import { expect, it } from "vitest";
import { youtubeId } from "./youtube";

it.each([
  ["https://www.youtube.com/watch?v=UQosz5VNsjY&t=55s", "UQosz5VNsjY"],
  ["https://youtu.be/UQosz5VNsjY?t=58", "UQosz5VNsjY"],
  ['<iframe width="560" src="https://www.youtube.com/embed/UQosz5VNsjY?start=58"></iframe>', "UQosz5VNsjY"],
  ["https://www.youtube.com/embed/UQosz5VNsjY", "UQosz5VNsjY"],
  ["UQosz5VNsjY", "UQosz5VNsjY"],
  ["https://www.youtube.com/watch?app=desktop&feature=youtu.be&v=7BvLp4VdW1A", "7BvLp4VdW1A"],
  // Not checked, so longer than an id.
  ["https://m.youtube.com/watch?v=0op1YgeiDl8-", "0op1YgeiDl8-"],
  ["חשבון פשוטhttps://www.youtube.com/watch?v=lgZtuGgAZvo", "lgZtuGgAZvo"],
])("reads the id of %s", (url, id) => {
  expect(youtubeId(url)).toBe(id);
});

it.each(["https://www.youtube.com/watch?x=1", "https://www.youtube.com/watch?v=UQoszאבגVN", "https://youtu.be/UQosz", ""])("crashes on %j, which has none", (url) => {
  expect(() => youtubeId(url)).toThrow("Not a valid YouTube url");
});

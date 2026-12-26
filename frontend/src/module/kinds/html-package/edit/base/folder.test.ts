import { expect, it } from "vitest";
import { readFolder } from "./folder";

function picked(path: string, content = "x"): File {
  const file = new File([content], path.split("/").at(-1) ?? "");
  Object.defineProperty(file, "webkitRelativePath", { value: path });
  return file;
}

it("reads the name of the folder and the paths inside it", () => {
  const folder = readFolder([picked("maze/index.html", "page"), picked("maze/img/cat.png")]);
  expect(folder?.name).toBe("maze");
  expect(folder?.files.map(({ path, size }) => [path, size])).toEqual([["index.html", 4], ["img/cat.png", 1]]);
});

it("leaves out what the activity doesn't use", () => {
  const paths = [".DS_Store", ".git/HEAD", "img/Thumbs.db", "__MACOSX/a.png", "app.js.map", "LICENSE", "lib/license.txt", "story.md", "app.js"];
  expect(readFolder(paths.map((path) => picked(`maze/${path}`)))?.files.map(({ path }) => path)).toEqual(["lib/license.txt", "story.md", "app.js"]);
});

it("writes an accent as one letter, as a page does", () => {
  expect(readFolder([picked("maze/cafe\u0301.png")])?.files[0]?.path).toBe("caf\u00e9.png");
});

it("is nothing when nothing was picked", () => {
  expect(readFolder([])).toBeUndefined();
});

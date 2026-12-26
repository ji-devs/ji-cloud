// Sutori stories: a link to one, or its embed code, which can start with a script. Cases: links.test.ts.
import { urlParser } from "./url";

const STORY_URL = /https:\/\/www\.sutori\.com\/(?:[a-z]{2}\/)?story\/([\w%-]+--[A-Za-z0-9]{20,})/;
const STORY_ID = /^[\w%-]+--[A-Za-z0-9]{20,}$/;

export const SUTORI_URL = urlParser(
  (url) => (STORY_ID.test(url) ? url : STORY_URL.exec(url)?.[1]),
  () => true,
  "Not a valid Sutori url",
);

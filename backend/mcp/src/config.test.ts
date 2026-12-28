// The addresses here are those that the API lets apps ask for, so the two lists have to be the same.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { MCP_URLS, ownUrl } from "./config";

test("the addresses are those of shared/rust/src/config.rs", () => {
  const rust = readFileSync("../../shared/rust/src/config.rs", "utf8");
  const start = rust.indexOf("fn mcp_urls(");
  const lists = rust.slice(start, rust.indexOf("\n    }", start));
  for (const [target, urls] of Object.entries(MCP_URLS)) {
    const name = `Self::${target.charAt(0).toUpperCase()}${target.slice(1)}`;
    const after = lists.slice(lists.indexOf(name) + name.length);
    const list = after.slice(0, after.indexOf("]"));
    assert.deepEqual([...list.matchAll(/"(https?:[^"]+)"/g)].map(([, url]) => url), urls, target);
  }
});

test("an app gets the address that it used, and nobody else's", () => {
  assert.equal(ownUrl("localhost:4113"), MCP_URLS.local[0]);
  assert.equal(ownUrl("evil.example"), MCP_URLS.local[0]);
});

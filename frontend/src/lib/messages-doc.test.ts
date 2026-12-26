// The dev book's page of messages (documentation/docs/frontend/messages.md) names every message there is, and no other.
import fs from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import {
  assetPlayerToPlayerPopup,
  audioMessageFromTop,
  audioMessageToTop,
  jigToModulePlayerMessage,
  moduleToAssetEditorMessage,
  moduleToJigEditorMessage,
  moduleToJigPlayerMessage,
  tryDecode,
  type Schema,
} from "../contract/index";

const page = fs.readFileSync(path.resolve(__dirname, "../../../documentation/docs/frontend/messages.md"), "utf8");

/** An enum's schema lists its messages when it refuses one. */
function messagesOf<T>(schema: Schema<T>): string[] {
  const answer = tryDecode(schema, "no such message", "0.6.5");
  if (answer.ok) throw new Error("read a message that doesn't exist");
  return (/expected one of (.+)$/.exec(answer.error)?.[1] ?? "").split(", ");
}

/** The first column of the table after the line that starts with the type's name. */
function documented(type: string): string[] {
  const after = page.split(`\n\`${type}\`, `)[1];
  const table = /(?:^\|.*\n)+/m.exec(after ?? "")?.[0] ?? "";
  return [...table.matchAll(/^\| `(\w+)`/gm)].flatMap(([, name]) => name ?? []);
}

it.each([
  ["ModuleToJigPlayerMessage", messagesOf(moduleToJigPlayerMessage)],
  ["JigToModulePlayerMessage", messagesOf(jigToModulePlayerMessage)],
  ["ModuleToJigEditorMessage", messagesOf(moduleToJigEditorMessage)],
  ["ModuleToAssetEditorMessage", messagesOf(moduleToAssetEditorMessage)],
  ["AssetPlayerToPlayerPopup", messagesOf(assetPlayerToPlayerPopup)],
  ["AudioMessageToTop", messagesOf(audioMessageToTop)],
  ["AudioMessageFromTop", messagesOf(audioMessageFromTop)],
])("documents every message of %s", (type, messages) => {
  expect(messages.length).toBeGreaterThan(1);
  expect(documented(type).sort()).toEqual([...messages].sort());
});

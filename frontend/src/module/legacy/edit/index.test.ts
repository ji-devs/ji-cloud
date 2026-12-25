import { expect, it, vi } from "vitest";
import { init } from "../../../lib/init";
import { startLegacyEdit } from "./index";

vi.mock("../../../lib/init");

it("only does the start that every bundle has, and leaves the page blank", async () => {
  document.body.innerHTML = '<div id="root"></div>';
  const request = vi.fn();
  vi.stubGlobal("fetch", request);
  await startLegacyEdit();
  expect(init).toHaveBeenCalledExactlyOnceWith();
  expect(request).not.toHaveBeenCalled();
  expect(document.getElementById("root")?.childNodes).toHaveLength(0);
});

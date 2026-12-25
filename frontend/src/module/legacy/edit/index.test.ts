import { expect, it, vi } from "vitest";
import { init } from "../../../lib/init";
import { startLegacyEdit } from "./index";

vi.mock("../../../lib/init");

it("says that the activity can't be edited", async () => {
  document.body.innerHTML = '<div id="root"></div>';
  await startLegacyEdit();
  expect(init).toHaveBeenCalledExactlyOnceWith();
  expect(document.querySelector("[data-testid='legacy.noEditor'] h1")?.textContent).toBe("This activity can't be edited");
});

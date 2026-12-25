// The empty plan choice in the builds that trap (sandbox, release): the page stays, and the select works on.
import { afterEach, expect, it, vi } from "vitest";
import { get, mount, stubBrowser } from "../../../ui/overlay/testing";
import { choose, cleanUp, makeUser, settle, startServer } from "./testing";
import { UsersPage } from "./users";

vi.mock("../../../lib/env", async (original) => ({ ...(await original<object>()), PANIC_MODE: "trap" }));
vi.mock("../../../lib/user", async (original) => ({ ...(await original<object>()), getUserId: () => "00000000-0000-4000-8000-0000000000a9" }));

afterEach(() => {
  cleanUp();
  vi.restoreAllMocks();
});

it("asks again after the crash of the empty choice (PB-Q-admin-people-18)", async () => {
  stubBrowser();
  vi.spyOn(console, "info").mockImplementation(() => {});
  const server = startServer();
  const users = [makeUser(1, { planType: "individual-basic-annually", subscriptionStatus: "Active" })];
  server.answers["GET /v1/user/browse"] = { users, pages: 1, totalUserCount: 1 };
  window.history.replaceState(null, "", "/admin/users");
  const root = document.createElement("div");
  root.id = "root";
  document.body.appendChild(root);
  mount(() => <UsersPage route="Table" />);
  await settle();
  const option = get('option[value="individual-pro-annually"]', HTMLOptionElement);
  const select = option.closest("select");
  if (select === null) throw new Error("no select");
  const uncaught = vi.fn((event: ErrorEvent) => event.preventDefault());
  window.addEventListener("error", uncaught);
  await choose(select, "");
  expect(uncaught).toHaveBeenCalledTimes(1);
  expect(document.querySelector("dialog")).toBeNull();
  await choose(select, "individual-pro-annually");
  window.removeEventListener("error", uncaught);
  expect(uncaught).toHaveBeenCalledTimes(1);
  expect(document.querySelector("dialog")?.textContent).toContain("Are you sure you want to upgrade the plan?");
});

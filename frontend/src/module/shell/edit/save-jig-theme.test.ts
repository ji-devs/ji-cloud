import { beforeEach, expect, it, vi } from "vitest";
import { api } from "../../../lib/api";
import { error } from "../../../ui/toasts/toasts";
import { NIL_UUID } from "./entry/state";
import { saveJigTheme } from "./save-jig-theme";

vi.mock("../../../lib/api", () => ({ api: { withAuth: vi.fn() } }));
vi.mock("../../../ui/toasts/toasts", () => ({ error: vi.fn() }));
beforeEach(() => vi.clearAllMocks());

const JIG = "00000000-0000-4000-8000-000000000001";

it("saves the theme for the JIG, and says so when that failed", async () => {
  vi.mocked(api.withAuth).mockResolvedValueOnce({ ok: true, value: null });
  await saveJigTheme({ jigId: JIG }, "Blank");
  expect(vi.mocked(api.withAuth).mock.calls).toEqual([["jig.UpdateDraftData", { jig_id: JIG }, { theme: "Blank" }]]);
  expect(error).not.toHaveBeenCalled();
  vi.mocked(api.withAuth).mockResolvedValueOnce({ ok: false, error: { kind: "Connection" } });
  await saveJigTheme({ jigId: JIG }, "Blank");
  expect(error).toHaveBeenCalledTimes(1);
});

it("asks nothing for the debug JIG and for anything but a JIG", async () => {
  await saveJigTheme({ jigId: NIL_UUID }, "Blank");
  await saveJigTheme({ playlistId: JIG }, "Blank");
  expect(api.withAuth).not.toHaveBeenCalled();
});

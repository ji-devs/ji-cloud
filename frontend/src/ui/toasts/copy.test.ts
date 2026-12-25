import { expect, it, vi } from "vitest";
import { copyWithToast } from "./copy";

const mock = vi.hoisted(() => ({ write: vi.fn(), success: vi.fn(), error: vi.fn() }));
vi.mock("../../lib/clipboard", () => ({ writeText: mock.write }));
vi.mock("./toasts", () => ({ success: mock.success, error: mock.error }));

it("says that the text was copied only when it was", async () => {
  mock.write.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
  await copyWithToast("000123", "Code copied");
  expect([mock.write.mock.calls, mock.success.mock.calls, mock.error.mock.calls.length]).toEqual([[["000123"]], [["Code copied"]], 0]);
  await copyWithToast("000123", "Code copied");
  expect([mock.success.mock.calls.length, mock.error.mock.calls.length]).toEqual([1, 1]);
});

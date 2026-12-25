// Unit-test teardown of the dom project (vite.config.ts setupFiles): after every test, no porting defect was
// counted (lib/crash countPortingDefect: an error reached the page's crash backstop, a routed body created a
// computation or a cleanup, or a never-valued routed memo was read outside a compute). Tests that cause one on
// purpose reset the counter in their own teardown, which runs before this one.
// The counter is the window property lib/crash keeps it in, read and reset without importing the module, so
// neither a test file's vi.mock of lib/crash nor a vi.resetModules() changes which counter is used.
import { afterEach, expect } from "vitest";

// External contract: lib/crash.ts PORTING_DEFECT_COUNT_PROPERTY.
const PORTING_DEFECT_COUNT_PROPERTY = "__jiCrashBackstopCount";

afterEach(() => {
  const count: unknown = Reflect.get(window, PORTING_DEFECT_COUNT_PROPERTY) ?? 0;
  // Reset before asserting, so one leaked defect fails only the test that leaked it (lib/crash keeps the count in
  // this property).
  Reflect.set(window, PORTING_DEFECT_COUNT_PROPERTY, 0);
  expect(count, "porting defects (backstop reached, computation created in a routed body, or a never-valued memo read without emitted)").toBe(0);
});

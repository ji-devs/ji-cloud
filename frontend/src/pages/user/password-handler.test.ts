import { flush } from "solid-js";
import { expect, it } from "vitest";
import { createPasswordHandler } from "./password-handler";

const EMPTY = "Password can't be empty";
const SHORT = "Your password should be at least 6 characters";

it.each([
  ["", EMPTY, "none"],
  ["a", SHORT, "weak"],
  ["12345", SHORT, "weak"],
  // Letters count, not bytes, and nothing is trimmed.
  ["ééé", SHORT, "weak"],
  ["סודסוד", null, "weak"],
  ["      ", null, "weak"],
  ["password", null, "weak"],
  ["hey<123", null, "average"],
  ["TestMeNow!", null, "average"],
  ["Imaginative-Say-Shoulder-Dish-0", null, "strong"],
] as const)("%j gives the error %j and is %s", (value, error, strength) => {
  const password = createPasswordHandler();
  password.updateValue(value);
  flush();
  expect([password.error(), password.strength(), password.passwordAcceptable(), password.getValue()]).toEqual([error, strength, error === null, value]);
});

it("is not acceptable while an error is set, and drops it on the next input", () => {
  const password = createPasswordHandler();
  password.updateValue("long enough");
  password.setError("from the server");
  flush();
  expect(password.error()).toBe("from the server");
  expect(password.passwordAcceptable()).toBe(false);
  password.updateValue("long enough");
  flush();
  expect(password.error()).toBeNull();
  expect(password.passwordAcceptable()).toBe(true);
});

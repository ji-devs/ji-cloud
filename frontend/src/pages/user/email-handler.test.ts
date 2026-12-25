import { expect, it } from "vitest";
import { createEmailHandler } from "./email-handler";
import { flush } from "solid-js";

it.each([
  ["", "Email address can't be empty"],
  ["   ", "Email address can't be empty"],
  ["user", "Invalid email"],
  ["a b@c.org", "Invalid email"],
  ["@", "Invalid email"],
  ["name@", "Invalid email"],
  ["name@site", "Invalid email"],
  ["name@site..org", "Invalid email"],
  ["a\tb@c.org", "Invalid email"],
  ["a.b+c@mail.site.co.il", null],
  [" user@example.org\n", null],
])("%j gives the error %j", (value, error) => {
  const email = createEmailHandler();
  email.updateValue(value);
  flush();
  expect(email.error()).toBe(error);
  expect(email.emailAcceptable()).toBe(error === null);
});

it("starts with the empty error, trims, and drops a set error on the next input", () => {
  const email = createEmailHandler();
  expect(email.error()).toBe("Email address can't be empty");
  email.updateValue(" user@example.org ");
  expect(email.getValue()).toBe("user@example.org");
  email.setError("from the server");
  flush();
  expect(email.error()).toBe("from the server");
  expect(email.emailAcceptable()).toBe(true);
  email.updateValue("user@example.org");
  flush();
  expect(email.error()).toBeNull();
});

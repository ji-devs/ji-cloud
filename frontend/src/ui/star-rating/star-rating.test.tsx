import { render } from "@solidjs/web";
import { createSignal, flush } from "solid-js";
import { expect, it, vi } from "vitest";
import { StarRating } from "./star-rating";
import styles from "./star-rating.module.css";

it("fills the stars up to the rating and asks for the clicked one, or for none when it is the rating", () => {
  const [rating, setRating] = createSignal(2);
  const onNumber = vi.fn();
  const container = document.body.appendChild(document.createElement("div"));
  render(() => <StarRating rating={rating()} onNumber={onNumber} />, container);
  const stars = [...container.querySelectorAll<HTMLElement>('[data-component="FaIcon"]')];
  const filled = () => stars.map((star) => star.classList.contains(styles["starFilled"] ?? ""));
  expect(filled()).toEqual([true, true, false]);
  stars[1]?.click();
  stars[2]?.click();
  expect(onNumber.mock.calls).toEqual([[{ number: 0 }], [{ number: 3 }]]);
  setRating(0);
  flush();
  expect(filled()).toEqual([false, false, false]);
});

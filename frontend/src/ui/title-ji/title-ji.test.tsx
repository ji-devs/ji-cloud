import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, expect, it } from "vitest";
import { TitleJi } from "./title-ji";

afterEach(() => { document.body.innerHTML = ""; });

it("is medium, red and of normal weight unless told otherwise, with paragraphs around it only on request", () => {
  render(() => <><TitleJi>one</TitleJi><TitleJi p color="black" size="small" weight="bold">two</TitleJi></>, document.body);
  flush();
  const texts = [...document.querySelectorAll<HTMLElement>("[data-size]")].map(({ dataset, textContent }) => [textContent, dataset["size"], dataset["color"], dataset["weight"]]);
  expect(texts).toEqual([["one", "medium", "red", "normal"], ["two", "small", "black", "bold"]]);
  expect(document.querySelectorAll("p")).toHaveLength(2);
});

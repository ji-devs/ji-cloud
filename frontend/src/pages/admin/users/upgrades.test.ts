import { expect, it } from "vitest";
import type { PlanType } from "../../../contract/index";
import { planTypeFromText, upgradesFrom } from "./upgrades";

const texts = (from: PlanType): string[] => upgradesFrom(from).map(({ text }) => text);

it("offers the plans of the same kind that are no step down, in the order of the enum", () => {
  expect(texts("individual-basic-monthly")).toEqual(["individual-basic-annually", "individual-pro-monthly", "individual-pro-annually"]);
  expect(texts("individual-basic-annually")).toEqual(["individual-pro-annually"]);
  expect(texts("individual-pro-monthly")).toEqual(["individual-pro-annually"]);
  expect(texts("individual-pro-annually")).toEqual([]);
  expect(texts("school-level3-monthly")).toEqual([
    ...["school-level-4-monthly", "school-unlimited-monthly", "school-level-3-annually", "school-level-4-annually", "school-unlimited-annually"],
  ]);
  expect(texts("school-level4-annually")).toEqual(["school-unlimited-annually"]);
  expect(texts("school-unlimited-monthly")).toEqual(["school-unlimited-annually"]);
});

it("reads the text of an option, not the API's spelling", () => {
  expect(planTypeFromText("school-level-2-annually")).toBe("school-level2-annually");
  expect(planTypeFromText("school-level2-annually")).toBeUndefined();
  expect(planTypeFromText("")).toBeUndefined();
});

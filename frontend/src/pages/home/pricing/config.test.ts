import { expect, it } from "vitest";
import { DEFAULT_PRICING_CONFIG, parsePricingConfig } from "./config";

const FILE = {
  discount_percentage_pro: 20,
  discount_percentage_basic: 10,
  discount_percentage_school: 5,
  promo_code_pro: "P",
  promo_code_basic: "B",
  promo_code_school: "S",
  bubble_title: "Hi",
  bubble_message: "",
  bubble_color: "red",
};

it("reads the nine fields; an empty text of the bubble is the default", () => {
  expect(parsePricingConfig(JSON.stringify(FILE))).toEqual({
    discountBasic: 10,
    discountPro: 20,
    discountSchool: 5,
    promoCodeBasic: "B",
    promoCodePro: "P",
    promoCodeSchool: "S",
    bubbleTitle: "Hi",
    bubbleMessage: DEFAULT_PRICING_CONFIG.bubbleMessage,
    bubbleColor: "red",
  });
});

it("refuses a file with a field that is missing or of another type", () => {
  for (const key of Object.keys(FILE)) expect(parsePricingConfig(JSON.stringify({ ...FILE, [key]: undefined }))).toBeUndefined();
  for (const discount of [-1, 1.5, "10", 2 ** 32, null]) expect(parsePricingConfig(JSON.stringify({ ...FILE, discount_percentage_basic: discount }))).toBeUndefined();
  for (const text of ["", "<html>", "[]", "null"]) expect(parsePricingConfig(text)).toBeUndefined();
});

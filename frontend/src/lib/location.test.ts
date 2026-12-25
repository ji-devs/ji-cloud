import { expect, it } from "vitest";
import { countryFromGoogleLocation } from "./location";

const place = (components: unknown): string => JSON.stringify({ input: "Fort Lee, NJ, USA", place: { address_components: components, html_attributions: [] } });
const US = { long_name: "United States", short_name: "US", types: ["country", "political"] };

it("finds the country of a stored place", () => {
  expect(countryFromGoogleLocation(place([{ long_name: "Fort Lee", short_name: "Fort Lee", types: ["locality"] }, {}, US]))).toEqual({ name: "United States", code: "US" });
});

it.each([null, undefined, "", "{", "null", "{}", { place: {} }, place([]), place({}), place([{ types: ["country"] }]), place([{ ...US, short_name: 1 }])])("%j has none", (location) => {
  expect(countryFromGoogleLocation(location)).toBeUndefined();
});

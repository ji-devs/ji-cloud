// The stored place of the old unit test, whole (frontend/apps/crates/utils/src/location.rs:47-107).
import { expect, it } from "vitest";
import { countryFromGoogleLocation } from "./location";

const PLACE = {
  input: "Fort Lee, NJ, USA",
  place: {
    address_components: [
      { long_name: "Fort Lee", short_name: "Fort Lee", types: ["locality", "political"] },
      { long_name: "Bergen County", short_name: "Bergen County", types: ["administrative_area_level_2", "political"] },
      { long_name: "New Jersey", short_name: "NJ", types: ["administrative_area_level_1", "political"] },
      { long_name: "United States", short_name: "US", types: ["country", "political"] },
      { long_name: "07024", short_name: "07024", types: ["postal_code"] },
    ],
    html_attributions: [],
  },
};

it("gets the country's code and name from a whole place", () => {
  expect(countryFromGoogleLocation(JSON.stringify(PLACE, null, 2))).toEqual({ name: "United States", code: "US" });
});

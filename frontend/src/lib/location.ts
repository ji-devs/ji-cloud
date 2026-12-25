// The country of a stored Google place (frontend/apps/crates/utils/src/location.rs).
//
// Consumers: the community member page. Cases: location.test.ts.
import { rethrowIfCrash } from "./crash";

export interface Country {
  readonly name: string;
  readonly code: string;
}

function get(value: unknown, key: string): unknown {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return undefined;
  return Object.hasOwn(value, key) ? Reflect.get(value, key) : undefined;
}

function parse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch (error) {
    rethrowIfCrash(error);
    return undefined;
  }
}

/** Country::from_google_location: the location is JSON inside a string; anything unexpected is None. */
export function countryFromGoogleLocation(location: unknown): Country | undefined {
  if (typeof location !== "string") return undefined;
  const components = get(get(parse(location), "place"), "address_components");
  if (!Array.isArray(components)) return undefined;
  const country: unknown = components.find((component: unknown) => {
    const types = get(component, "types");
    return Array.isArray(types) && types.includes("country");
  });
  const code = get(country, "short_name");
  const name = get(country, "long_name");
  return typeof code === "string" && typeof name === "string" ? { name, code } : undefined;
}

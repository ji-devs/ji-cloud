// The part of Google's Places API that the address field uses.
//
// Owns: the types. Consumers: ui/input-location.
// External contract: the Google Maps script of the page template (backend/pages/templates/spa.html) defines window.google.

export interface PlacePrediction {
  readonly placeId: string;
  readonly text: { readonly text: string };
  /** The part after the main text; a country alone has none. */
  readonly secondaryText?: unknown;
}

export interface AddressComponent {
  readonly longText?: string | null;
  readonly shortText?: string | null;
  readonly types?: readonly string[];
}

export interface GooglePlace {
  readonly addressComponents?: readonly AddressComponent[] | null;
  fetchFields(request: { readonly fields: readonly string[] }): Promise<unknown>;
}

export interface PlacesLibrary {
  AutocompleteSuggestion: {
    fetchAutocompleteSuggestions(request: {
      readonly input: string;
      readonly includedPrimaryTypes: readonly string[];
    }): Promise<{ readonly suggestions: readonly { readonly placePrediction?: PlacePrediction | null }[] }>;
  };
  Place: new (options: { readonly id: string }) => GooglePlace;
}

declare global {
  interface Window {
    google?: { readonly maps: { readonly places: PlacesLibrary } };
  }
}

/** Throws where the script did not load; the callers take that as an answer without places. */
export function placesLibrary(): PlacesLibrary {
  if (window.google === undefined) throw new ReferenceError("google is not defined");
  return window.google.maps.places;
}

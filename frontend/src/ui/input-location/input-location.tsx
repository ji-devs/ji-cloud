// An address field with Google's suggestions below it (elements/src/core/inputs/primitives/location.ts). Consumers: the
// member page's details; registration and the settings use the same element. Cases: input-location.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { rethrowIfCrash } from "../../lib/crash";
import { createMutable } from "../../lib/mutable";
import { routedEffect, routedOnCleanup } from "../../lib/routed";
import { hostAttrs, type HostProps } from "../host";
import styles from "./input-location.module.css";
import { placesLibrary } from "./places-api";

const STR_LOADING = "Loading...";

/** A click on a suggestion comes after the blur of the field (location.ts:236-243). */
const BLUR_DELAY_MS = 200;
/** Google is asked once the typing pauses. */
const TYPING_PAUSE_MS = 250;

interface Prediction {
  readonly description: string;
  readonly placeId: string;
}

/** The chosen place in the shape that is saved: Google's older one. */
export interface LocationData {
  readonly input: string;
  readonly place: { readonly address_components: readonly { readonly long_name: string; readonly short_name: string; readonly types: readonly string[] }[] };
}

/** A place that was only typed, as JSON; null for none. Nobody knows its country. */
export function typedLocation(text: string): string | null {
  const data: LocationData = { input: text, place: { address_components: [] } };
  return text.trim() === "" ? null : JSON.stringify(data);
}

export interface InputLocationProps {
  /** The saved place, a LocationData as JSON; its `input` is the text shown. Empty: no text. */
  locationAsString?: string | undefined;
  placeholder?: string | undefined;
  /** Typed text. */
  onInput?: ((detail: { value: string }) => void) | undefined;
  /** A suggestion was chosen: the LocationData as JSON, or null when Google does not give the place. */
  onGoogleLocation?: ((detail: { rawJson: string | null }) => void) | undefined;
  /** data-testid of the <input>. */
  testId?: string | undefined;
  host?: HostProps | undefined;
}

function shownText(location: string): string {
  if (location === "") return "";
  const saved: unknown = JSON.parse(location);
  const input: unknown = typeof saved === "object" && saved !== null ? Reflect.get(saved, "input") : undefined;
  // As a field shows them: nothing for null, "undefined" when there is none (location.ts:77-83).
  return input === null ? "" : String(input);
}

export function InputLocation(props: InputLocationProps): JSX.Element {
  const root = hostAttrs("InputLocation", styles["host"], () => props.host);
  const value = createMutable("");
  const predictions = createMutable<readonly Prediction[]>([]);
  const activeIndex = createMutable(-1);
  const loading = createMutable(false);
  let input: HTMLInputElement | undefined;
  routedEffect(
    () => ({ text: shownText(props.locationAsString ?? "") }),
    ({ text }) => value.set(text),
  );

  /** Only the answer to the newest question counts. */
  let asked = 0;
  let typing: ReturnType<typeof setTimeout> | undefined;
  routedOnCleanup(() => clearTimeout(typing));
  const closeList = (): void => {
    clearTimeout(typing);
    asked += 1;
    loading.set(false);
    predictions.set([]);
    activeIndex.set(-1);
  };

  const fetchPredictions = async (text: string): Promise<void> => {
    if (text.trim() === "") {
      closeList();
      return;
    }
    clearTimeout(typing);
    const question = ++asked;
    if (predictions.get().length === 0) loading.set(true);
    try {
      const { suggestions } = await placesLibrary().AutocompleteSuggestion.fetchAutocompleteSuggestions({ input: text, includedPrimaryTypes: ["geocode"] });
      if (question !== asked) return;
      predictions.set(
        suggestions.flatMap(({ placePrediction }) => (placePrediction ? [{ description: placePrediction.text.text, placeId: placePrediction.placeId }] : [])),
      );
    } catch (error) {
      rethrowIfCrash(error);
      if (question !== asked) return;
      predictions.set([]);
    }
    activeIndex.set(-1);
    loading.set(false);
  };

  const placeOf = async ({ description, placeId }: Prediction): Promise<string | null> => {
    try {
      const place = new (placesLibrary().Place)({ id: placeId });
      await place.fetchFields({ fields: ["addressComponents"] });
      const data: LocationData = {
        input: description,
        place: {
          address_components: (place.addressComponents ?? []).map((component) => ({
            long_name: component.longText || "",
            short_name: component.shortText || "",
            types: component.types ?? [],
          })),
        },
      };
      return JSON.stringify(data);
    } catch (error) {
      rethrowIfCrash(error);
      return null;
    }
  };

  const select = async (prediction: Prediction): Promise<void> => {
    value.set(prediction.description);
    closeList();
    // Until the place is there, and if it never comes, this is what stands in the field.
    props.onInput?.({ value: prediction.description });
    props.onGoogleLocation?.({ rawJson: await placeOf(prediction) });
  };

  const onInput = (event: { readonly currentTarget: HTMLInputElement }): void => {
    const text = event.currentTarget.value;
    value.set(text);
    props.onInput?.({ value: text });
    clearTimeout(typing);
    if (text.trim() === "") closeList();
    else {
      if (predictions.get().length === 0) loading.set(true);
      typing = setTimeout(() => void fetchPredictions(text), TYPING_PAUSE_MS);
    }
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    const list = predictions.get();
    if (list.length === 0) {
      if (event.key === "ArrowDown" && value.get().trim() !== "") {
        event.preventDefault();
        void fetchPredictions(value.get());
      }
      return;
    }
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        activeIndex.set(Math.min(activeIndex.get() + 1, list.length - 1));
        return;
      case "ArrowUp":
        event.preventDefault();
        activeIndex.set(Math.max(activeIndex.get() - 1, 0));
        return;
      case "Enter": {
        event.preventDefault();
        const chosen = list[activeIndex.get()];
        if (chosen !== undefined) void select(chosen);
        return;
      }
      case "Escape":
        closeList();
    }
  };

  // InputWrapper focuses the field it holds: that is the <input> (location.ts:85-87).
  const passFocus = (element: HTMLElement): void => {
    element.focus = () => input?.focus();
  };
  return (
    <span {...root} ref={passFocus}>
      <input
        data-shadow
        ref={input}
        class={styles["input"]}
        form=""
        placeholder={props.placeholder ?? ""}
        type="text"
        value={value.signal()}
        onInput={onInput}
        onKeyDown={onKeyDown}
        onBlur={() => setTimeout(closeList, BLUR_DELAY_MS)}
        autocomplete="off"
        data-testid={props.testId}
      />
      <Show
        when={!loading.signal()}
        fallback={
          <ul class={styles["dropdown"]}>
            <li class={[styles["line"], styles["loading"]]}>{STR_LOADING}</li>
          </ul>
        }
      >
        <Show when={predictions.signal().length > 0}>
          <ul class={styles["dropdown"]}>
            <For each={predictions.signal()}>
              {(prediction, at) => (
                <li class={[styles["line"], { [styles["active"] ?? ""]: at() === activeIndex.signal() }]} onMouseDown={() => void select(prediction)}>
                  {prediction.description}
                </li>
              )}
            </For>
          </ul>
        </Show>
      </Show>
    </span>
  );
}

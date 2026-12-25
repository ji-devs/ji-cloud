// Test support of the image, category and table pages: made-up images, metadata and AI sessions, and what the tests read from
// the page. The server is that of ../users/testing.
import { flush } from "solid-js";
import type { Category, ImageAiRun, ImageAiSession, ImageAiVariation, ImageMetadata, MetadataResponse } from "../../../contract/index";
import { IMAGE_TAGS, imageTagDisplayName } from "../../../module/systems/image-search/tag";
import { get } from "../../../ui/overlay/testing";

export const uuid = (at: number): string => `00000000-0000-4000-8000-${String(at).padStart(12, "0")}`;
const DATE = "2024-01-02T03:04:05Z";

export function makeImage(at: number, image: Partial<ImageMetadata> = {}): ImageMetadata {
  return {
    id: uuid(at),
    name: `Image ${at}`,
    description: `About ${at}`,
    translated_description: {},
    is_premium: false,
    size: "Sticker",
    kind: "png",
    publish_at: null,
    styles: [],
    tags: [],
    age_ranges: [],
    affiliations: [],
    categories: [],
    created_at: DATE,
    updated_at: null,
    ...image,
  };
}

const item = (at: number, display_name: string): { id: string; display_name: string; created_at: string; updated_at: null } => ({ id: uuid(at), display_name, created_at: DATE, updated_at: null });
export const STYLES = [item(201, "Cartoon"), item(202, "Photo")];
export const AGES = [item(211, "Kindergarten"), item(212, "Teens")].map((age) => ({ ...age, short_display_name: null }));
export const STREAMS = [item(221, "Pluralistic")];
export const METADATA: MetadataResponse = { image_styles: STYLES, animation_styles: [], age_ranges: AGES, affiliations: STREAMS, resource_types: [], subjects: [], image_tags: [] };
export const TAGS = { image_tags: IMAGE_TAGS.map((index) => ({ index, display_name: imageTagDisplayName(index) })) };

export const makeCategory = (at: number, name: string, children: Category[] = []): Category => ({ id: uuid(at), name, children, user_scopes: [], created_at: DATE, updated_at: null });
/** Holidays (Passover (Seder), Purim) and Hebrew. */
export const CATEGORIES = {
  categories: [makeCategory(301, "Holidays", [makeCategory(302, "Passover", [makeCategory(303, "Seder")]), makeCategory(304, "Purim")]), makeCategory(305, "Hebrew")],
};

export function makeVariation(n: number, variation: Partial<ImageAiVariation> = {}): ImageAiVariation {
  return {
    id: uuid(400 + n),
    n,
    label: n === 0 ? "Source" : `Version ${n}`,
    is_source: n === 0,
    parent_variation_id: null,
    width: 100,
    height: 100,
    has_alpha: true,
    url: `https://pictures.test/${n}.png`,
    download_url: `https://pictures.test/${n}.png?download`,
    created_by_run_id: null,
    saved_as_image_id: null,
    ...variation,
  };
}

export function makeRun(at: number, run: Partial<ImageAiRun> = {}): ImageAiRun {
  return {
    id: uuid(500 + at),
    message: `message ${at}`,
    had_mask: false,
    base_variation_id: null,
    status: "Done",
    status_text: null,
    assistant_text: `answer ${at}`,
    error: null,
    service_calls: [],
    service_cost_micro_usd: 0,
    cost_micro_usd: 0,
    result_variation_ids: [],
    created_at: DATE,
    finished_at: null,
    ...run,
  };
}

export function makeSession(session: Partial<ImageAiSession> = {}): ImageAiSession {
  return {
    id: uuid(600),
    source_image_id: uuid(1),
    status: "Active",
    current_variation_id: uuid(400),
    spend_micro_usd: 0,
    variations: [makeVariation(0)],
    runs: [],
    created_at: DATE,
    updated_at: DATE,
    ...session,
  };
}

export const textOf = (element: Element | null | undefined): string => (element?.textContent ?? "").replace(/\s+/g, " ").trim();
export const textsOf = (selector: string, root: ParentNode = document): string[] => [...root.querySelectorAll(selector)].map(textOf);
export const partOf = (name: string, root: ParentNode = document): HTMLElement => get(`[data-component="${name}"]`, HTMLElement, root);

/** The first component of this name whose text is `text`. */
export function named(name: string, text: string, root: ParentNode = document): HTMLElement {
  const found = [...root.querySelectorAll<HTMLElement>(`[data-component="${name}"]`)].find((each) => textOf(each) === text);
  if (found === undefined) throw new Error(`no ${name} ${text}`);
  return found;
}

/** The message shown last. */
export const lastToast = (): string | undefined => textsOf('[data-testid="toast.item"]').at(-1);

export const isLoading = (): boolean => document.querySelector('[data-component="WindowLoaderBlock"] section') !== null;
export const hasCrashed = (): boolean => document.querySelector("panic-message") !== null;

/** Types into a field without leaving it; `change` also leaves it. */
export function type(field: HTMLInputElement | HTMLTextAreaElement, text: string, change = false): void {
  field.value = text;
  field.dispatchEvent(new InputEvent("input", { bubbles: true, composed: true }));
  if (change) field.dispatchEvent(new Event("change", { bubbles: true }));
  flush();
}

/** Ticks or unticks the box with this label. */
export function tick(label: string, root: ParentNode = document): void {
  get("input", HTMLInputElement, named("InputCheckbox", label, root)).click();
  flush();
}

/** Gives a file field a file, as the browser's dialog does. */
export function chooseFile(field: HTMLInputElement, file: File): void {
  Object.defineProperty(field, "files", { value: [file], configurable: true });
  field.dispatchEvent(new Event("change", { bubbles: true }));
}

/** The JSON body of a request line of the server ("PATCH /path {…}"). */
export const bodyOf = (line: string | undefined): unknown => JSON.parse(line?.slice(line.indexOf("{")) ?? "null");

// Support of this folder's tests: the publish page of an asset that is already loaded, behind a stubbed server.
// Consumers: publish.test.tsx, resources/resources.test.tsx.
import { flush } from "solid-js";
import { type AssetEditRoute, fixtures, type Asset, type AssetId, type Category, type MetadataResponse } from "../../../../../contract/index";
import { fillFromAsset } from "../../../../../lib/editable-asset/index";
import { OverlayContainer } from "../../../../../ui/overlay-container/overlay-container";
import { get, mount, stubBrowser } from "../../../../../ui/overlay/testing";
import type { EditDeps, AssetEditState } from "../state";
import { editorOf, JIG, settle, stubServer, uuid, type Server } from "../testing";
import { Publish } from "./publish";

export const AGES = [uuid(301), uuid(302)] as const;
export const AFFILIATION = uuid(311);
export const RESOURCE_TYPE = uuid(321);
export const HOLIDAYS = uuid(331);
export const CHANUKAH = uuid(332);

const TIME = "2024-05-01T12:30:00Z";
const category = (id: string, name: string, children: Category[] = []): Category => ({ id, name, children, user_scopes: [], created_at: TIME, updated_at: null });
export const CATEGORIES = [category(HOLIDAYS, "Holidays", [category(CHANUKAH, "Chanukah")])];

const LISTED = { created_at: TIME, updated_at: null, index: 0 } as const;
const META: MetadataResponse = {
  image_styles: [],
  animation_styles: [],
  age_ranges: [
    { ...LISTED, id: AGES[0], display_name: "Ages 3-4", short_display_name: "3-4" },
    { ...LISTED, id: AGES[1], display_name: "Ages 5-6", short_display_name: "5-6" },
  ],
  affiliations: [{ ...LISTED, id: AFFILIATION, display_name: "None" }],
  resource_types: [{ ...LISTED, id: RESOURCE_TYPE, display_name: "Worksheet" }],
  subjects: [],
  image_tags: [],
};

type Kind = "jig" | "playlist" | "resource" | "course";
/** Answers everything the page asks for; the user has published `jigs` JIGs. */
export function publishServer(asset: Asset, jigs = 0): Server {
  const server = stubServer();
  const kind = Object.keys(asset)[0] ?? "";
  server.on("GET /v1/category", { body: { categories: CATEGORIES } });
  server.on("GET /v1/metadata", { body: META });
  server.on("GET /v1/user/me/profile", { body: { ...fixtures.r2UserProfileListsFull, jig_count: jigs, account_summary: null } });
  server.on(`PATCH /v1/${kind}/${JIG}`, { status: 204 });
  server.on(`PUT /v1/${kind}/${JIG}/draft/publish`, { status: 204 });
  server.on(`GET /v1/${kind}/${JIG}/draft`, { body: Object.values(asset)[0] });
  return server;
}

const ID: Readonly<Record<Kind, AssetId>> = { jig: { jigId: JIG }, playlist: { playlistId: JIG }, resource: { resourceId: JIG }, course: { courseId: JIG } } as const;

function kindOf(asset: Asset): Kind {
  return "jig" in asset ? "jig" : "playlist" in asset ? "playlist" : "resource" in asset ? "resource" : "course";
}

/** The editor with the asset loaded, not yet shown. */
export function editorWithAsset(asset: Asset, deps?: EditDeps): AssetEditState {
  const kind = kindOf(asset);
  const route: Readonly<Record<Kind, AssetEditRoute>> = { jig: { Jig: [JIG, "Publish"] }, playlist: { Playlist: [JIG, "Publish"] }, resource: { Resource: [JIG, "Landing"] }, course: { Course: [JIG, "Publish"] } };
  const spots = "jig" in asset ? asset.jig.jigData.modules.map((module) => ({ module })) : [];
  const editor = editorOf(ID[kind], route[kind], spots, deps);
  fillFromAsset(editor.asset, asset);
  editor.isLoaded.set(true);
  return editor;
}

export async function openPublish(editor: AssetEditState): Promise<void> {
  stubBrowser();
  Element.prototype.scrollIntoView = () => undefined;
  mount(() => (
    <>
      <OverlayContainer />
      <Publish editor={editor} />
    </>
  ));
  await settle();
}

export const byTestId = (id: string): HTMLElement => get(`[data-testid="publish.${id}"]`, HTMLElement);
export const has = (selector: string): boolean => document.querySelector(selector) !== null;
export const textsOf = (selector: string): string[] => [...document.querySelectorAll(selector)].map(({ textContent }) => textContent.trim());

export async function click(element: HTMLElement): Promise<void> {
  element.click();
  flush();
  await settle();
}

export async function type(id: string, value: string, event: "input" | "change" = "input"): Promise<void> {
  const field = byTestId(id);
  if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) throw new Error(`${id} is no field`);
  field.value = value;
  field.dispatchEvent(new Event(event, { bubbles: true }));
  await settle();
}

export function optionOf(select: HTMLElement, label: string): HTMLElement {
  const option = [...select.querySelectorAll<HTMLElement>('[role="option"]')].find(({ textContent }) => textContent.trim() === label);
  if (option === undefined) throw new Error(`no option ${label}`);
  return option;
}

export async function choose(id: string, label: string): Promise<void> {
  await click(optionOf(byTestId(id), label));
}

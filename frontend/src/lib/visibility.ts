// What an admin has hidden from the person who is looking: activities that they can't add and parts of the site that they
// can't use (shared/rust/src/domain/visibility.rs). The API refuses what is hidden; this keeps it off the screen.
//
// Owns: the answer of the API, asked for once per page load, by the first who wants to know. Until it is there, and where
// the API can't say, what shows is what an admin has not decided on: DEFAULTS.
// Consumers: the module picker, the sidebar's menus, the page after a module's preview, the image search, the AI Creator,
// KidZones and the page header. Cases: visibility.test.ts.
import type { HiddenItems, ModuleKind, SiteFeature } from "../contract/index";
import { api } from "./api";
import { handleCrash } from "./crash";
import { REMOTE_TARGET } from "./env";
import { createMutable } from "./mutable";

/** VisibilityItem::is_visible_by_default */
const DEFAULTS: HiddenItems =
  REMOTE_TARGET === "release"
    ? { modules: ["Tracing", "WordPuzzles", "AlefBetWheel", "ShoreshWheel", "HtmlPackage", "DigSite", "SayIt"], features: ["aiCreator", "classMate"] }
    : { modules: [], features: ["classMate"] };

const hidden = createMutable(DEFAULTS);
const known = createMutable(false);
let loading: Promise<void> | undefined;

async function askApi(): Promise<void> {
  const { result } = await api.withAuthStatus("visibility.GetHidden", {});
  if (result.ok) hidden.set(result.value);
  known.set(true);
}

/** Asks the API, the first time only. It has answered, or can't, once the promise is done. */
function load(): Promise<void> {
  // It starts in a microtask, so a component can ask while it is being made.
  loading ??= Promise.resolve().then(askApi).then(undefined, handleCrash);
  return loading;
}

/** Tracked: whether it is known what is hidden, for what must not show and then go. */
export function isVisibilityKnown(): boolean {
  void load();
  return known.signal();
}

/** Tracked: whether the activity can be added to a JIG. */
export function isModuleVisible(kind: ModuleKind): boolean {
  void load();
  return !hidden.signal().modules.includes(kind);
}

/** Tracked: whether the person has the feature. */
export function isFeatureVisible(feature: SiteFeature): boolean {
  void load();
  return !hidden.signal().features.includes(feature);
}

/** isFeatureVisible, once it is known. */
export async function askFeatureVisible(feature: SiteFeature): Promise<boolean> {
  await load();
  return !hidden.get().features.includes(feature);
}

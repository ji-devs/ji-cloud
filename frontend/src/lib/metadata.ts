// The metadata lists and the category tree, loaded once per page (frontend/apps/crates/utils/src/metadata.rs).
//
// Owns: the page's one metadata request pair. Consumers: filters, publish forms, asset cards, image search.
// Cases: metadata.test.ts.
import type { Affiliation, AgeRange, Category, CategoryId, ImageStyle, ImageTag, MetadataResponse, ResourceType } from "../contract/index";
import { createAsyncLoader, type LoaderTask } from "./async-loader";
import { unwrapOkJi } from "./crash";

interface Metadata {
  readonly meta: MetadataResponse;
  readonly categoryLabelLookup: ReadonlyMap<CategoryId, string>;
}

let loading: Promise<Metadata> | undefined;

function addCategoryLabels(categories: readonly Category[], lookup: Map<CategoryId, string>): void {
  for (const category of categories) {
    lookup.set(category.id, category.name);
    addCategoryLabels(category.children ?? [], lookup);
  }
}

async function load(...[run, client]: Parameters<LoaderTask>): Promise<Metadata> {
  // join!: both requests go out together, and either failure crashes the loading task alone. The answer to the other
  // request then wakes the crashed task, which panics once more (lib/async-loader).
  const [meta, category] = await Promise.all([
    run(client.noAuth("meta.Get", {})).then(unwrapOkJi),
    run(client.noAuth("category.Get", {}, { ids: "", scope: "Descendants" })).then(unwrapOkJi),
  ]);
  const categoryLabelLookup = new Map<CategoryId, string>();
  addCategoryLabels(category.categories, categoryLabelLookup);
  return { meta, categoryLabelLookup };
}

/** get_metadata: every caller shares the one load. */
// Legacy behavior: after a failed load nobody who asked, or asks later, ever gets an answer, and nothing is asked
// again (frontend/apps/crates/utils/src/metadata.rs:70-108, PB-Q-_shared-chrome-16).
function getMetadata(): Promise<Metadata> {
  loading ??= new Promise((resolve) => {
    // spawn_local: one task, which nothing replaces or cancels.
    createAsyncLoader().load(async (...task) => resolve(await load(...task)));
  });
  return loading;
}

export async function getImageStyles(): Promise<ImageStyle[]> {
  return (await getMetadata()).meta.image_styles;
}

export async function getAgeRanges(): Promise<AgeRange[]> {
  return (await getMetadata()).meta.age_ranges;
}

export async function getAffiliations(): Promise<Affiliation[]> {
  return (await getMetadata()).meta.affiliations;
}

export async function getResourceTypes(): Promise<ResourceType[]> {
  return (await getMetadata()).meta.resource_types;
}

export async function getImageTags(): Promise<ImageTag[]> {
  return (await getMetadata()).meta.image_tags;
}

/** Category id to name, over the whole tree. */
export async function getCategoryLabelLookup(): Promise<ReadonlyMap<CategoryId, string>> {
  return (await getMetadata()).categoryLabelLookup;
}

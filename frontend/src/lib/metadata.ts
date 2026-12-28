// The metadata lists and the category tree, loaded once per page (frontend/apps/crates/utils/src/metadata.rs).
//
// Owns: the page's one metadata request pair. Consumers: filters, publish forms, asset cards, image search.
// Cases: metadata.test.ts.
import type { Affiliation, AgeRange, Category, CategoryId, ImageStyle, ImageTag, MetadataResponse, ResourceType } from "../contract/index";
import { createAsyncLoader, type LoaderTask } from "./async-loader";

interface Metadata {
  readonly meta: MetadataResponse;
  readonly categoryLabelLookup: ReadonlyMap<CategoryId, string>;
}

const FIRST_RETRY_MS = 2_000;
const LAST_RETRY_MS = 30_000;

let loading: Promise<Metadata> | undefined;

function addCategoryLabels(categories: readonly Category[], lookup: Map<CategoryId, string>): void {
  for (const category of categories) {
    lookup.set(category.id, category.name);
    addCategoryLabels(category.children ?? [], lookup);
  }
}

async function load(...[run, client]: Parameters<LoaderTask>): Promise<Metadata | undefined> {
  const [meta, category] = await Promise.all([
    run(client.noAuth("meta.Get", {})),
    run(client.noAuth("category.Get", {}, { ids: "", scope: "Descendants" })),
  ]);
  if (!meta.ok || !category.ok) return undefined;
  const categoryLabelLookup = new Map<CategoryId, string>();
  addCategoryLabels(category.value.categories, categoryLabelLookup);
  return { meta: meta.value, categoryLabelLookup };
}

/** Every caller shares the one load, which asks again after a failure until it has the lists. */
function getMetadata(): Promise<Metadata> {
  loading ??= new Promise((resolve) => {
    const loader = createAsyncLoader();
    const attempt = (wait: number): void => {
      loader.load(async (...task) => {
        const metadata = await load(...task);
        if (metadata !== undefined) return resolve(metadata);
        setTimeout(() => attempt(Math.min(wait * 2, LAST_RETRY_MS)), wait);
      });
    };
    attempt(FIRST_RETRY_MS);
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

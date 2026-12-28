// What the four curation pages have in common: the list of assets, its pages, order and search, and the asset that is
// open (frontend/apps/crates/entry/admin/src/{jig,playlist,resource,course}_curation/state.rs).
//
// Owns: CurationState and CurationKind, the requests in which the four differ. Consumers: pages/admin/*-curation.
// Cases: curation.test.tsx.
import type { AdminRoute, Affiliation, AgeRange, Category, Client, ResourceType, Result } from "../../../contract/index";
import { createAsyncLoader, type AsyncLoader } from "../../../lib/async-loader";
import type { EditableAsset } from "../../../lib/editable-asset";
import { createMutable, type Mutable } from "../../../lib/mutable";

export interface AssetList<A> {
  readonly assets: readonly A[];
  readonly totalPages: number;
}

type Saved = Promise<Result<unknown, unknown>>;

/** The requests of one asset type. An answer of null: the request failed. */
export interface CurationKind<A extends EditableAsset, O extends string> {
  browse(client: Client, page: number, orderBy: O): Promise<AssetList<A> | null>;
  search(client: Client, q: string, page: number): Promise<AssetList<A> | null>;
  /** None for courses, which have no details. */
  getDraft?(client: Client, id: string): Promise<A | null>;
  saveDraft(client: Client, asset: A): Saved;
  /** The privacy alone, in the draft. */
  savePrivacy(client: Client, asset: A): Saved;
  saveAdminData(client: Client, asset: A): Saved;
  publish(client: Client, asset: A): Saved;
  /** The URL of an asset's details, or of the table. */
  route(id: string | null): AdminRoute;
}

export interface CurationState<A extends EditableAsset, O extends string> {
  readonly kind: CurationKind<A, O>;
  readonly assets: Mutable<readonly A[]>;
  /** The searched text; null: browse. */
  readonly query: Mutable<string | null>;
  /** Of the list. */
  readonly loader: AsyncLoader;
  readonly metaLoader: AsyncLoader;
  /** The list could not be loaded. */
  readonly hasFailed: Mutable<boolean>;
  /** The list is to be loaded when the table shows. */
  readonly isStale: Mutable<boolean>;
  /** How many saves are running or waiting. */
  readonly saving: Mutable<number>;
  readonly saves: { last: Promise<void> };
  readonly ages: Mutable<readonly AgeRange[]>;
  readonly affiliations: Mutable<readonly Affiliation[]>;
  readonly resourceTypes: Mutable<readonly ResourceType[]>;
  /** The tree. */
  readonly categories: Mutable<readonly Category[]>;
  /** From 0. */
  readonly activePage: Mutable<number>;
  /** Null until the first list. */
  readonly totalPages: Mutable<number | null>;
  readonly orderBy: Mutable<O>;
}

export function createCurationState<A extends EditableAsset, O extends string>(kind: CurationKind<A, O>, orderBy: O): CurationState<A, O> {
  return {
    kind,
    assets: createMutable<readonly A[]>([]),
    query: createMutable<string | null>(null),
    loader: createAsyncLoader(),
    metaLoader: createAsyncLoader(),
    hasFailed: createMutable(false),
    isStale: createMutable(true),
    saving: createMutable(0),
    saves: { last: Promise.resolve() },
    ages: createMutable<readonly AgeRange[]>([]),
    affiliations: createMutable<readonly Affiliation[]>([]),
    resourceTypes: createMutable<readonly ResourceType[]>([]),
    categories: createMutable<readonly Category[]>([]),
    activePage: createMutable(0),
    totalPages: createMutable<number | null>(null),
    orderBy: createMutable(orderBy),
  };
}

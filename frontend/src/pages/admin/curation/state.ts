// What the four curation pages have in common: the list of assets, its pages, order and search, and the asset that is
// open (frontend/apps/crates/entry/admin/src/{jig,playlist,resource,course}_curation/state.rs).
//
// Owns: CurationState and CurationKind, the requests in which the four differ. Consumers: pages/admin/*-curation.
// Cases: curation.test.tsx.
import type { AdminRoute, Affiliation, AgeRange, Client, Result } from "../../../contract/index";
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
  saveAdminData(client: Client, asset: A): Saved;
  publish(client: Client, asset: A): Saved;
  /** The URL of an asset's details, or of the table. */
  route(id: string | null): AdminRoute;
}

export interface CurationState<A extends EditableAsset, O extends string> {
  readonly kind: CurationKind<A, O>;
  /** The asset whose details show; null: the table. */
  readonly openId: Mutable<string | null>;
  readonly assets: Mutable<readonly A[]>;
  /** The searched text; null: browse. */
  readonly query: Mutable<string | null>;
  readonly loader: AsyncLoader;
  readonly ages: Mutable<readonly AgeRange[]>;
  readonly affiliations: Mutable<readonly Affiliation[]>;
  /** From 0. */
  readonly activePage: Mutable<number>;
  /** Null until the first list. */
  readonly totalPages: Mutable<number | null>;
  readonly orderBy: Mutable<O>;
}

export function createCurationState<A extends EditableAsset, O extends string>(kind: CurationKind<A, O>, openId: string | null, orderBy: O): CurationState<A, O> {
  return {
    kind,
    openId: createMutable(openId),
    assets: createMutable<readonly A[]>([]),
    query: createMutable<string | null>(null),
    loader: createAsyncLoader(),
    ages: createMutable<readonly AgeRange[]>([]),
    affiliations: createMutable<readonly Affiliation[]>([]),
    activePage: createMutable(0),
    totalPages: createMutable<number | null>(null),
    orderBy: createMutable(orderBy),
  };
}

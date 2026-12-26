// A resource being edited (frontend/apps/crates/utils/src/editable_asset/editable_resource.rs).
//
// Owns: EditableResource. Consumers: the resource editor, the publish pages, admin curation. Cases: editable-asset.test.ts.
import type {
  AdditionalResource,
  AffiliationId,
  AgeRangeId,
  Answer,
  CategoryId,
  LiteModule,
  PrivacyLevel,
  ResourceId,
  ResourceRating,
  ResourceResponse,
  ResourceUpdateAdminDataRequest,
  ResourceUpdateDraftDataRequest,
} from "../../contract/index";
import { api } from "../api";
import { isDebugLog, REMOTE_TARGET } from "../env";
import { createMutable, type Mutable } from "../mutable";
import { copyCollection, EPOCH, fillFields } from "./fields";

/** The values of the reactive fields. */
interface ResourceValues {
  cover: LiteModule | null;
  publishedAt: string | null;
  displayName: string;
  description: string;
  ageRanges: Set<AgeRangeId>;
  language: string;
  categories: Set<CategoryId>;
  affiliations: Set<AffiliationId>;
  additionalResources: AdditionalResource[];
  privacyLevel: PrivacyLevel;
  otherKeywords: string;
  rating: ResourceRating | null;
  blocked: boolean;
  premium: boolean;
  likes: number;
  views: number;
}

function valuesOf(resource: ResourceResponse): ResourceValues {
  const { resourceData: data, adminData: admin } = resource;
  return {
    cover: data.cover,
    publishedAt: resource.publishedAt,
    displayName: data.displayName,
    description: data.description,
    ageRanges: new Set(data.ageRanges),
    language: data.language,
    categories: new Set(data.categories),
    affiliations: new Set(data.affiliations),
    additionalResources: data.additionalResources,
    privacyLevel: data.privacyLevel,
    otherKeywords: data.otherKeywords,
    rating: admin.rating,
    blocked: admin.blocked,
    premium: admin.premium,
    likes: resource.likes,
    views: resource.views,
  };
}

function emptyValues(): ResourceValues {
  return {
    cover: null,
    publishedAt: null,
    displayName: "",
    description: "",
    ageRanges: new Set(),
    language: "",
    categories: new Set(),
    affiliations: new Set(),
    additionalResources: [],
    privacyLevel: "public",
    otherKeywords: "",
    rating: null,
    blocked: false,
    premium: false,
    likes: 0,
    views: 0,
  };
}

export class EditableResource {
  readonly kind = "resource";
  readonly cover: Mutable<LiteModule | null>;
  readonly publishedAt: Mutable<string | null>;
  readonly displayName: Mutable<string>;
  readonly description: Mutable<string>;
  readonly ageRanges: Mutable<Set<AgeRangeId>>;
  readonly language: Mutable<string>;
  readonly categories: Mutable<Set<CategoryId>>;
  readonly affiliations: Mutable<Set<AffiliationId>>;
  readonly additionalResources: Mutable<AdditionalResource[]>;
  readonly privacyLevel: Mutable<PrivacyLevel>;
  readonly otherKeywords: Mutable<string>;
  readonly rating: Mutable<ResourceRating | null>;
  /** Whether the server may have a rating, which then has to be taken away by name. */
  private wasRated: boolean;
  readonly blocked: Mutable<boolean>;
  readonly premium: Mutable<boolean>;
  readonly likes: Mutable<number>;
  readonly views: Mutable<number>;

  private constructor(
    readonly id: ResourceId,
    values: ResourceValues,
    readonly authorName: string | null,
    readonly createdAt: string,
  ) {
    this.cover = createMutable(values.cover);
    this.publishedAt = createMutable(values.publishedAt);
    this.displayName = createMutable(values.displayName);
    this.description = createMutable(values.description);
    this.ageRanges = createMutable(values.ageRanges);
    this.language = createMutable(values.language);
    this.categories = createMutable(values.categories);
    this.affiliations = createMutable(values.affiliations);
    this.additionalResources = createMutable(values.additionalResources);
    this.privacyLevel = createMutable(values.privacyLevel);
    this.otherKeywords = createMutable(values.otherKeywords);
    this.rating = createMutable(values.rating);
    this.wasRated = values.rating !== null;
    this.blocked = createMutable(values.blocked);
    this.premium = createMutable(values.premium);
    this.likes = createMutable(values.likes);
    this.views = createMutable(values.views);
  }

  static fromResponse(resource: ResourceResponse): EditableResource {
    return new EditableResource(resource.id, valuesOf(resource), resource.authorName, resource.resourceData.createdAt);
  }

  /** The record before its resource is loaded; fill completes it. */
  static fromId(id: ResourceId): EditableResource {
    return new EditableResource(id, emptyValues(), null, EPOCH);
  }

  /** fill_from_resource: everything but the id, authorName and createdAt. */
  fill(resource: ResourceResponse): void {
    fillFields<ResourceValues>(this, valuesOf(resource));
    this.wasRated = this.rating.get() !== null;
  }

  deepClone(): EditableResource {
    const values: ResourceValues = {
      cover: this.cover.get(),
      publishedAt: this.publishedAt.get(),
      displayName: this.displayName.get(),
      description: this.description.get(),
      ageRanges: copyCollection(this.ageRanges.get()),
      language: this.language.get(),
      categories: copyCollection(this.categories.get()),
      affiliations: copyCollection(this.affiliations.get()),
      additionalResources: copyCollection(this.additionalResources.get()),
      privacyLevel: this.privacyLevel.get(),
      otherKeywords: this.otherKeywords.get(),
      rating: this.rating.get(),
      blocked: this.blocked.get(),
      premium: this.premium.get(),
      likes: this.likes.get(),
      views: this.views.get(),
    };
    return new EditableResource(this.id, values, this.authorName, this.createdAt);
  }

  /** resource_signal: the tracked read of the one additional resource a resource has. */
  resourceSignal(): AdditionalResource | null {
    const resources = this.additionalResources.signal();
    // log::info!: only the local and sandbox builds have a logger.
    if (isDebugLog(REMOTE_TARGET)) console.info(String(resources.length));
    return resources[0] ?? null;
  }

  /** to_resource_update_request. The additional resources have their own endpoints. */
  toUpdateRequest(): ResourceUpdateDraftDataRequest {
    return {
      displayName: this.displayName.get(),
      language: this.language.get(),
      categories: [...this.categories.get()],
      ageRanges: [...this.ageRanges.get()],
      affiliations: [...this.affiliations.get()],
      description: this.description.get(),
      privacyLevel: this.privacyLevel.get(),
      otherKeywords: this.otherKeywords.get(),
    };
  }

  toUpdateAdminDataRequest(): ResourceUpdateAdminDataRequest {
    const rating = this.rating.get();
    this.wasRated ||= rating !== null;
    return {
      ...(this.wasRated ? { rating } : {}),
      blocked: this.blocked.get(),
      premium: this.premium.get(),
    };
  }

  saveDraft(): Promise<Answer<"resource.UpdateDraftData">> {
    return api.withAuth("resource.UpdateDraftData", { resource_id: this.id }, this.toUpdateRequest());
  }

  saveAdminData(): Promise<Answer<"resource.ResourceAdminDataUpdate">> {
    return api.withAuth("resource.ResourceAdminDataUpdate", { resource_id: this.id }, this.toUpdateAdminDataRequest());
  }

  publish(): Promise<Answer<"resource.Publish">> {
    return api.withAuth("resource.Publish", { resource_id: this.id });
  }
}

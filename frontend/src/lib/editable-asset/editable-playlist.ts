// A playlist being edited (frontend/apps/crates/utils/src/editable_asset/editable_playlist.rs).
//
// Owns: EditablePlaylist. Consumers: the playlist editor, the publish pages, admin curation. Cases: editable-asset.test.ts.
import type {
  AdditionalResource,
  AffiliationId,
  AgeRangeId,
  Answer,
  CategoryId,
  JigId,
  LiteModule,
  PlaylistId,
  PlaylistRating,
  PlaylistResponse,
  PlaylistUpdateAdminDataRequest,
  PlaylistUpdateDraftDataRequest,
  PrivacyLevel,
} from "../../contract/index";
import { api } from "../api";
import { createMutable, type Mutable } from "../mutable";
import { copyCollection, fillFields } from "./fields";

/** The values of the reactive fields. */
interface PlaylistValues {
  cover: LiteModule | null;
  items: JigId[];
  publishedAt: string | null;
  displayName: string;
  description: string;
  ageRanges: Set<AgeRangeId>;
  language: string;
  categories: Set<CategoryId>;
  affiliations: Set<AffiliationId>;
  additionalResources: AdditionalResource[];
  otherKeywords: string;
  privacyLevel: PrivacyLevel;
  rating: PlaylistRating | null;
  blocked: boolean;
  premium: boolean;
  requiresSignature: boolean;
}

function valuesOf(playlist: PlaylistResponse): PlaylistValues {
  const { playlistData: data, adminData: admin } = playlist;
  return {
    cover: data.cover,
    items: data.items,
    publishedAt: playlist.publishedAt,
    displayName: data.displayName,
    description: data.description,
    ageRanges: new Set(data.ageRanges),
    language: data.language,
    categories: new Set(data.categories),
    affiliations: new Set(data.affiliations),
    additionalResources: data.additionalResources,
    otherKeywords: data.otherKeywords,
    privacyLevel: data.privacyLevel,
    rating: admin.rating,
    blocked: admin.blocked,
    premium: admin.premium,
    requiresSignature: admin.requiresSignature,
  };
}

function emptyValues(): PlaylistValues {
  return {
    cover: null,
    items: [],
    publishedAt: null,
    displayName: "",
    description: "",
    ageRanges: new Set(),
    language: "",
    categories: new Set(),
    affiliations: new Set(),
    additionalResources: [],
    otherKeywords: "",
    privacyLevel: "public",
    rating: null,
    blocked: false,
    premium: false,
    requiresSignature: true,
  };
}

export class EditablePlaylist {
  readonly kind = "playlist";
  readonly cover: Mutable<LiteModule | null>;
  readonly items: Mutable<JigId[]>;
  readonly publishedAt: Mutable<string | null>;
  readonly displayName: Mutable<string>;
  readonly description: Mutable<string>;
  readonly ageRanges: Mutable<Set<AgeRangeId>>;
  readonly language: Mutable<string>;
  readonly categories: Mutable<Set<CategoryId>>;
  readonly affiliations: Mutable<Set<AffiliationId>>;
  readonly additionalResources: Mutable<AdditionalResource[]>;
  readonly otherKeywords: Mutable<string>;
  readonly privacyLevel: Mutable<PrivacyLevel>;
  readonly rating: Mutable<PlaylistRating | null>;
  readonly blocked: Mutable<boolean>;
  readonly premium: Mutable<boolean>;
  readonly requiresSignature: Mutable<boolean>;

  private constructor(
    readonly id: PlaylistId,
    values: PlaylistValues,
    readonly authorName: string | null,
  ) {
    this.cover = createMutable(values.cover);
    this.items = createMutable(values.items);
    this.publishedAt = createMutable(values.publishedAt);
    this.displayName = createMutable(values.displayName);
    this.description = createMutable(values.description);
    this.ageRanges = createMutable(values.ageRanges);
    this.language = createMutable(values.language);
    this.categories = createMutable(values.categories);
    this.affiliations = createMutable(values.affiliations);
    this.additionalResources = createMutable(values.additionalResources);
    this.otherKeywords = createMutable(values.otherKeywords);
    this.privacyLevel = createMutable(values.privacyLevel);
    this.rating = createMutable(values.rating);
    this.blocked = createMutable(values.blocked);
    this.premium = createMutable(values.premium);
    this.requiresSignature = createMutable(values.requiresSignature);
  }

  static fromResponse(playlist: PlaylistResponse): EditablePlaylist {
    return new EditablePlaylist(playlist.id, valuesOf(playlist), playlist.authorName);
  }

  /** The record before its playlist is loaded; fill completes it. */
  static fromId(id: PlaylistId): EditablePlaylist {
    return new EditablePlaylist(id, emptyValues(), null);
  }

  // Legacy behavior: a loaded playlist does not fill otherKeywords, so the next save of a record made from an id clears them
  // (frontend/apps/crates/utils/src/editable_asset/editable_playlist.rs:103-126, PB-T070-LIB-01).
  /** fill_from_playlist: everything but the id, authorName and otherKeywords. */
  fill(playlist: PlaylistResponse): void {
    const { otherKeywords: _notFilled, ...values } = valuesOf(playlist);
    fillFields<Omit<PlaylistValues, "otherKeywords">>(this, values);
  }

  deepClone(): EditablePlaylist {
    const values: PlaylistValues = {
      cover: this.cover.get(),
      items: copyCollection(this.items.get()),
      publishedAt: this.publishedAt.get(),
      displayName: this.displayName.get(),
      description: this.description.get(),
      ageRanges: copyCollection(this.ageRanges.get()),
      language: this.language.get(),
      categories: copyCollection(this.categories.get()),
      affiliations: copyCollection(this.affiliations.get()),
      additionalResources: copyCollection(this.additionalResources.get()),
      otherKeywords: this.otherKeywords.get(),
      privacyLevel: this.privacyLevel.get(),
      rating: this.rating.get(),
      blocked: this.blocked.get(),
      premium: this.premium.get(),
      requiresSignature: this.requiresSignature.get(),
    };
    return new EditablePlaylist(this.id, values, this.authorName);
  }

  /** to_playlist_update_request. The items and the additional resources have their own endpoints. */
  toUpdateRequest(): PlaylistUpdateDraftDataRequest {
    return {
      displayName: this.displayName.get(),
      description: this.description.get(),
      language: this.language.get(),
      privacyLevel: this.privacyLevel.get(),
      otherKeywords: this.otherKeywords.get(),
      categories: [...this.categories.get()],
      ageRanges: [...this.ageRanges.get()],
      affiliations: [...this.affiliations.get()],
    };
  }

  toUpdateAdminDataRequest(): PlaylistUpdateAdminDataRequest {
    const rating = this.rating.get();
    return {
      // Legacy behavior: clearing the rating is not sent, so the old one stays
      // (frontend/apps/crates/utils/src/editable_asset/editable_playlist.rs:172, PB-Q-admin-curation-29).
      ...(rating === null ? {} : { rating }),
      blocked: this.blocked.get(),
      premium: this.premium.get(),
      requiresSignature: this.requiresSignature.get(),
    };
  }

  saveDraft(): Promise<Answer<"playlist.UpdateDraftData">> {
    return api.withAuth("playlist.UpdateDraftData", { playlist_id: this.id }, this.toUpdateRequest());
  }

  saveAdminData(): Promise<Answer<"playlist.PlaylistAdminDataUpdate">> {
    return api.withAuth("playlist.PlaylistAdminDataUpdate", { playlist_id: this.id }, this.toUpdateAdminDataRequest());
  }

  publish(): Promise<Answer<"playlist.Publish">> {
    return api.withAuth("playlist.Publish", { playlist_id: this.id });
  }
}

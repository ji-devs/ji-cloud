// A JIG being edited (frontend/apps/crates/utils/src/editable_asset/editable_jig.rs).
//
// Owns: EditableJig. Consumers: the JIG editor, the publish pages, admin curation. Cases: editable-asset.test.ts.
import type {
  AdditionalResource,
  AffiliationId,
  AgeRangeId,
  Answer,
  AssessReviewSettings,
  AudioBackground,
  AudioFeedbackNegative,
  AudioFeedbackPositive,
  CategoryId,
  JigId,
  JigRating,
  JigResponse,
  JigUpdateAdminDataRequest,
  JigUpdateDraftDataRequest,
  LiteModule,
  PrivacyLevel,
  TextDirection,
  ThemeId,
} from "../../contract/index";
import { api } from "../api";
import { DEFAULT_TEXT_DIRECTION } from "../direction";
import { createMutable, type Mutable } from "../mutable";
import { DEFAULT_THEME_ID } from "../themes";
import { copyCollection, EPOCH, fillFields } from "./fields";

/** The values of the reactive fields. */
interface JigValues {
  cover: LiteModule | null;
  modules: LiteModule[];
  publishedAt: string | null;
  displayName: string;
  description: string;
  ageRanges: Set<AgeRangeId>;
  language: string;
  categories: Set<CategoryId>;
  affiliations: Set<AffiliationId>;
  additionalResources: AdditionalResource[];
  privacyLevel: PrivacyLevel;
  theme: ThemeId;
  audioBackground: AudioBackground | null;
  feedbackPositive: Set<AudioFeedbackPositive>;
  feedbackNegative: Set<AudioFeedbackNegative>;
  direction: TextDirection;
  scoring: boolean;
  dragAssist: boolean;
  otherKeywords: string;
  rating: JigRating | null;
  blocked: boolean;
  premium: boolean;
  requiresSignature: boolean;
  likes: number;
  plays: number;
  assessReview: AssessReviewSettings | null;
}

function valuesOf(jig: JigResponse): JigValues {
  const { jigData: data, adminData: admin } = jig;
  return {
    // Legacy behavior: the first module is the cover, whatever its kind
    // (frontend/apps/crates/utils/src/editable_asset/editable_jig.rs:68, PB-Q-asset-edit-44).
    cover: data.modules[0] ?? null,
    modules: data.modules,
    publishedAt: jig.publishedAt,
    displayName: data.displayName,
    description: data.description,
    ageRanges: new Set(data.ageRanges),
    language: data.language,
    categories: new Set(data.categories),
    affiliations: new Set(data.affiliations),
    additionalResources: data.additionalResources,
    privacyLevel: data.privacyLevel,
    theme: data.theme,
    audioBackground: data.audioBackground,
    feedbackPositive: new Set(data.audioEffects.feedbackPositive),
    feedbackNegative: new Set(data.audioEffects.feedbackNegative),
    direction: data.defaultPlayerSettings.direction,
    scoring: data.defaultPlayerSettings.scoring,
    dragAssist: data.defaultPlayerSettings.dragAssist,
    otherKeywords: data.otherKeywords,
    rating: admin.rating,
    blocked: admin.blocked,
    premium: admin.premium,
    requiresSignature: admin.requiresSignature,
    likes: jig.likes,
    plays: jig.plays,
    assessReview: data.assessReview ?? null,
  };
}

function emptyValues(): JigValues {
  return {
    cover: null,
    modules: [],
    publishedAt: null,
    displayName: "",
    description: "",
    ageRanges: new Set(),
    language: "",
    categories: new Set(),
    affiliations: new Set(),
    additionalResources: [],
    privacyLevel: "public",
    theme: DEFAULT_THEME_ID,
    audioBackground: null,
    feedbackPositive: new Set(),
    feedbackNegative: new Set(),
    direction: DEFAULT_TEXT_DIRECTION,
    scoring: false,
    dragAssist: false,
    otherKeywords: "",
    rating: null,
    blocked: false,
    premium: false,
    requiresSignature: true,
    likes: 0,
    plays: 0,
    assessReview: null,
  };
}

export class EditableJig {
  readonly kind = "jig";
  // cover and modules are only read here: the module endpoints change them.
  readonly cover: Mutable<LiteModule | null>;
  readonly modules: Mutable<LiteModule[]>;
  readonly publishedAt: Mutable<string | null>;
  readonly displayName: Mutable<string>;
  readonly description: Mutable<string>;
  readonly ageRanges: Mutable<Set<AgeRangeId>>;
  readonly language: Mutable<string>;
  readonly categories: Mutable<Set<CategoryId>>;
  readonly affiliations: Mutable<Set<AffiliationId>>;
  readonly additionalResources: Mutable<AdditionalResource[]>;
  readonly privacyLevel: Mutable<PrivacyLevel>;
  readonly theme: Mutable<ThemeId>;
  readonly audioBackground: Mutable<AudioBackground | null>;
  readonly feedbackPositive: Mutable<Set<AudioFeedbackPositive>>;
  readonly feedbackNegative: Mutable<Set<AudioFeedbackNegative>>;
  readonly direction: Mutable<TextDirection>;
  readonly scoring: Mutable<boolean>;
  readonly dragAssist: Mutable<boolean>;
  readonly otherKeywords: Mutable<string>;
  readonly rating: Mutable<JigRating | null>;
  readonly blocked: Mutable<boolean>;
  readonly premium: Mutable<boolean>;
  readonly requiresSignature: Mutable<boolean>;
  readonly likes: Mutable<number>;
  readonly plays: Mutable<number>;
  /** Set on Assess & Review JIGs. */
  readonly assessReview: Mutable<AssessReviewSettings | null>;

  private constructor(
    readonly id: JigId,
    values: JigValues,
    readonly authorName: string | null,
    readonly createdAt: string,
  ) {
    this.cover = createMutable(values.cover);
    this.modules = createMutable(values.modules);
    this.publishedAt = createMutable(values.publishedAt);
    this.displayName = createMutable(values.displayName);
    this.description = createMutable(values.description);
    this.ageRanges = createMutable(values.ageRanges);
    this.language = createMutable(values.language);
    this.categories = createMutable(values.categories);
    this.affiliations = createMutable(values.affiliations);
    this.additionalResources = createMutable(values.additionalResources);
    this.privacyLevel = createMutable(values.privacyLevel);
    this.theme = createMutable(values.theme);
    this.audioBackground = createMutable(values.audioBackground);
    this.feedbackPositive = createMutable(values.feedbackPositive);
    this.feedbackNegative = createMutable(values.feedbackNegative);
    this.direction = createMutable(values.direction);
    this.scoring = createMutable(values.scoring);
    this.dragAssist = createMutable(values.dragAssist);
    this.otherKeywords = createMutable(values.otherKeywords);
    this.rating = createMutable(values.rating);
    this.blocked = createMutable(values.blocked);
    this.premium = createMutable(values.premium);
    this.requiresSignature = createMutable(values.requiresSignature);
    this.likes = createMutable(values.likes);
    this.plays = createMutable(values.plays);
    this.assessReview = createMutable(values.assessReview);
  }

  static fromResponse(jig: JigResponse): EditableJig {
    return new EditableJig(jig.id, valuesOf(jig), jig.authorName, jig.jigData.createdAt);
  }

  /** The record before its JIG is loaded; fill completes it. */
  static fromId(id: JigId): EditableJig {
    return new EditableJig(id, emptyValues(), null, EPOCH);
  }

  /** fill_from_jig: everything but the id, authorName and createdAt. */
  fill(jig: JigResponse): void {
    fillFields<JigValues>(this, valuesOf(jig));
  }

  deepClone(): EditableJig {
    const values: JigValues = {
      cover: this.cover.get(),
      modules: copyCollection(this.modules.get()),
      publishedAt: this.publishedAt.get(),
      displayName: this.displayName.get(),
      description: this.description.get(),
      ageRanges: copyCollection(this.ageRanges.get()),
      language: this.language.get(),
      categories: copyCollection(this.categories.get()),
      affiliations: copyCollection(this.affiliations.get()),
      additionalResources: copyCollection(this.additionalResources.get()),
      privacyLevel: this.privacyLevel.get(),
      theme: this.theme.get(),
      audioBackground: this.audioBackground.get(),
      feedbackPositive: copyCollection(this.feedbackPositive.get()),
      feedbackNegative: copyCollection(this.feedbackNegative.get()),
      direction: this.direction.get(),
      scoring: this.scoring.get(),
      dragAssist: this.dragAssist.get(),
      otherKeywords: this.otherKeywords.get(),
      rating: this.rating.get(),
      blocked: this.blocked.get(),
      premium: this.premium.get(),
      requiresSignature: this.requiresSignature.get(),
      likes: this.likes.get(),
      plays: this.plays.get(),
      assessReview: this.assessReview.get(),
    };
    return new EditableJig(this.id, values, this.authorName, this.createdAt);
  }

  /** to_jig_update_request. The additional resources have their own endpoints. */
  toUpdateRequest(): JigUpdateDraftDataRequest {
    return {
      displayName: this.displayName.get(),
      language: this.language.get(),
      categories: [...this.categories.get()],
      ageRanges: [...this.ageRanges.get()],
      affiliations: [...this.affiliations.get()],
      description: this.description.get(),
      defaultPlayerSettings: { direction: this.direction.get(), scoring: this.scoring.get(), dragAssist: this.dragAssist.get() },
      theme: this.theme.get(),
      audioBackground: this.audioBackground.get(),
      audioEffects: { feedbackPositive: [...this.feedbackPositive.get()], feedbackNegative: [...this.feedbackNegative.get()] },
      privacyLevel: this.privacyLevel.get(),
      otherKeywords: this.otherKeywords.get(),
    };
  }

  toUpdateAdminDataRequest(): JigUpdateAdminDataRequest {
    const rating = this.rating.get();
    return {
      // Legacy behavior: clearing the rating is not sent, so the old one stays
      // (frontend/apps/crates/utils/src/editable_asset/editable_jig.rs:243, PB-Q-admin-curation-29).
      ...(rating === null ? {} : { rating }),
      blocked: this.blocked.get(),
      premium: this.premium.get(),
      requiresSignature: this.requiresSignature.get(),
    };
  }

  saveDraft(): Promise<Answer<"jig.UpdateDraftData">> {
    return api.withAuth("jig.UpdateDraftData", { jig_id: this.id }, this.toUpdateRequest());
  }

  saveAdminData(): Promise<Answer<"jig.JigAdminDataUpdate">> {
    return api.withAuth("jig.JigAdminDataUpdate", { jig_id: this.id }, this.toUpdateAdminDataRequest());
  }

  publish(): Promise<Answer<"jig.Publish">> {
    return api.withAuth("jig.Publish", { jig_id: this.id });
  }
}

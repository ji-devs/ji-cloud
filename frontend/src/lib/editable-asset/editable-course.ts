// A course being edited (frontend/apps/crates/utils/src/editable_asset/editable_course.rs).
//
// Owns: EditableCourse. Consumers: the course editor, the publish pages, admin curation. Cases: editable-asset.test.ts.
import type {
  AdditionalResource,
  Answer,
  CategoryId,
  CourseId,
  CourseRating,
  CourseResponse,
  CourseUnit,
  CourseUpdateAdminDataRequest,
  CourseUpdateDraftDataRequest,
  LiteModule,
  PrivacyLevel,
} from "../../contract/index";
import { api } from "../api";
import { createMutable, type Mutable } from "../mutable";
import { copyCollection, fillFields } from "./fields";

/** The values of the reactive fields. */
interface CourseValues {
  cover: LiteModule | null;
  units: CourseUnit[];
  publishedAt: string | null;
  displayName: string;
  description: string;
  language: string;
  duration: number | null;
  categories: Set<CategoryId>;
  additionalResources: AdditionalResource[];
  privacyLevel: PrivacyLevel;
  rating: CourseRating | null;
  blocked: boolean;
  premium: boolean;
  requiresSignature: boolean;
}

function valuesOf(course: CourseResponse): CourseValues {
  const { courseData: data, adminData: admin } = course;
  return {
    cover: data.cover,
    units: data.units,
    publishedAt: course.publishedAt,
    displayName: data.displayName,
    description: data.description,
    language: data.language,
    duration: data.duration,
    categories: new Set(data.categories),
    additionalResources: data.additionalResources,
    privacyLevel: data.privacyLevel,
    rating: admin.rating,
    blocked: admin.blocked,
    premium: admin.premium,
    requiresSignature: admin.requiresSignature,
  };
}

function emptyValues(): CourseValues {
  return {
    cover: null,
    units: [],
    publishedAt: null,
    displayName: "",
    description: "",
    language: "",
    duration: null,
    categories: new Set(),
    additionalResources: [],
    privacyLevel: "public",
    rating: null,
    blocked: false,
    premium: false,
    requiresSignature: true,
  };
}

export class EditableCourse {
  readonly kind = "course";
  readonly cover: Mutable<LiteModule | null>;
  readonly units: Mutable<CourseUnit[]>;
  readonly publishedAt: Mutable<string | null>;
  readonly displayName: Mutable<string>;
  readonly description: Mutable<string>;
  readonly language: Mutable<string>;
  readonly duration: Mutable<number | null>;
  readonly categories: Mutable<Set<CategoryId>>;
  readonly additionalResources: Mutable<AdditionalResource[]>;
  readonly privacyLevel: Mutable<PrivacyLevel>;
  readonly rating: Mutable<CourseRating | null>;
  readonly blocked: Mutable<boolean>;
  readonly premium: Mutable<boolean>;
  readonly requiresSignature: Mutable<boolean>;

  private constructor(
    readonly id: CourseId,
    values: CourseValues,
  ) {
    this.cover = createMutable(values.cover);
    this.units = createMutable(values.units);
    this.publishedAt = createMutable(values.publishedAt);
    this.displayName = createMutable(values.displayName);
    this.description = createMutable(values.description);
    this.language = createMutable(values.language);
    this.duration = createMutable(values.duration);
    this.categories = createMutable(values.categories);
    this.additionalResources = createMutable(values.additionalResources);
    this.privacyLevel = createMutable(values.privacyLevel);
    this.rating = createMutable(values.rating);
    this.blocked = createMutable(values.blocked);
    this.premium = createMutable(values.premium);
    this.requiresSignature = createMutable(values.requiresSignature);
  }

  static fromResponse(course: CourseResponse): EditableCourse {
    return new EditableCourse(course.id, valuesOf(course));
  }

  /** The record before its course is loaded; fill completes it. */
  static fromId(id: CourseId): EditableCourse {
    return new EditableCourse(id, emptyValues());
  }

  // Legacy behavior: a loaded course does not fill the duration
  // (frontend/apps/crates/utils/src/editable_asset/editable_course.rs:93-113, PB-T070-LIB-02).
  /** fill_from_course: everything but the id and duration. */
  fill(course: CourseResponse): void {
    const { duration: _notFilled, ...values } = valuesOf(course);
    fillFields<Omit<CourseValues, "duration">>(this, values);
  }

  deepClone(): EditableCourse {
    const values: CourseValues = {
      cover: this.cover.get(),
      units: copyCollection(this.units.get()),
      publishedAt: this.publishedAt.get(),
      displayName: this.displayName.get(),
      description: this.description.get(),
      language: this.language.get(),
      duration: this.duration.get(),
      categories: copyCollection(this.categories.get()),
      additionalResources: copyCollection(this.additionalResources.get()),
      privacyLevel: this.privacyLevel.get(),
      rating: this.rating.get(),
      blocked: this.blocked.get(),
      premium: this.premium.get(),
      requiresSignature: this.requiresSignature.get(),
    };
    return new EditableCourse(this.id, values);
  }

  // Legacy behavior: a changed duration is not part of the request, so it is never saved
  // (frontend/apps/crates/utils/src/editable_asset/editable_course.rs:137-149, PB-Q-asset-edit-06).
  /** to_course_update_request. The units and the additional resources have their own endpoints. */
  toUpdateRequest(): CourseUpdateDraftDataRequest {
    return {
      displayName: this.displayName.get(),
      description: this.description.get(),
      language: this.language.get(),
      privacyLevel: this.privacyLevel.get(),
      categories: [...this.categories.get()],
    };
  }

  toUpdateAdminDataRequest(): CourseUpdateAdminDataRequest {
    const rating = this.rating.get();
    return {
      // Legacy behavior: clearing the rating is not sent, so the old one stays
      // (frontend/apps/crates/utils/src/editable_asset/editable_course.rs:153, PB-Q-admin-curation-29).
      ...(rating === null ? {} : { rating }),
      blocked: this.blocked.get(),
      premium: this.premium.get(),
      requiresSignature: this.requiresSignature.get(),
    };
  }

  saveDraft(): Promise<Answer<"course.UpdateDraftData">> {
    return api.withAuth("course.UpdateDraftData", { course_id: this.id }, this.toUpdateRequest());
  }

  saveAdminData(): Promise<Answer<"course.CourseAdminDataUpdate">> {
    return api.withAuth("course.CourseAdminDataUpdate", { course_id: this.id }, this.toUpdateAdminDataRequest());
  }

  publish(): Promise<Answer<"course.Publish">> {
    return api.withAuth("course.Publish", { course_id: this.id });
  }
}

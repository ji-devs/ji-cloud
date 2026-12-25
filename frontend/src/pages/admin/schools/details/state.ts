// One school: its fields, its account and its members (frontend/apps/crates/entry/admin/src/schools/details/state.rs).
//
// Consumers: school-details and its parts. Cases: ../schools.test.tsx.
import type { Account, AccountUser, AdminSchool, ImageId, InviteSchoolUserFailure, SchoolId, SchoolName, UpdateSchoolAccountRequest } from "../../../../contract/index";
import { createEditableField, createNullableEditableField, type EditableField } from "../../../../lib/editable-field";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import type { SchoolsState } from "../state";
import type { SchoolNameState } from "./school-name/state";

/** What the section of the members shows above their table. */
export type CurrentAction = "Viewing" | "AddUsers" | "AddingUsers" | { readonly failures: readonly InviteSchoolUserFailure[] };

export interface SchoolDetailsState {
  readonly parent: SchoolsState;
  readonly schoolId: SchoolId;
  /** null until the first answer. Each answer makes the form anew. */
  readonly school: Mutable<EditableAdminSchool | null>;
  readonly account: Mutable<Account | null>;
  readonly users: Mutable<readonly AccountUser[]>;
  readonly currentAction: Mutable<CurrentAction>;
  /** The internal name editor, in place of the form. */
  readonly editingName: Mutable<SchoolNameState | null>;
}

export function createSchoolDetailsState(parent: SchoolsState, schoolId: SchoolId): SchoolDetailsState {
  return {
    parent,
    schoolId,
    school: createMutable<EditableAdminSchool | null>(null),
    account: createMutable<Account | null>(null),
    users: createMutable<readonly AccountUser[]>([]),
    currentAction: createMutable<CurrentAction>("Viewing"),
    editingName: createMutable<SchoolNameState | null>(null),
  };
}

type Field<T> = EditableField<T, T>;

export interface EditableAdminSchool {
  readonly id: SchoolId;
  readonly internalSchoolName: SchoolName | null;
  readonly verified: boolean;
  readonly schoolName: Field<string>;
  readonly email: Field<string>;
  readonly location: Field<unknown>;
  readonly description: Field<string | null>;
  readonly profileImage: Field<ImageId | null>;
  readonly website: Field<string | null>;
  readonly organizationType: Field<string | null>;
}

export function adminSchoolToEditableAdminSchool(school: AdminSchool): EditableAdminSchool {
  return {
    id: school.id,
    internalSchoolName: school.internal_school_name ?? null,
    verified: school.verified,
    schoolName: createEditableField(school.school_name),
    email: createEditableField(school.email),
    location: createEditableField(school.location ?? null),
    description: createNullableEditableField(school.description),
    profileImage: createNullableEditableField(school.profile_image),
    website: createNullableEditableField(school.website),
    organizationType: createNullableEditableField(school.organization_type),
  };
}

/** The tracked read: whether anything was set, also to what it was before. */
export function isSchoolChanged(school: EditableAdminSchool): boolean {
  const { schoolName, email, location, description, profileImage, website, organizationType } = school;
  return [schoolName, email, location, description, profileImage, website, organizationType].some((field) => field.changedSignal());
}

/** Only what was set; null empties a field. */
export function editableAdminSchoolToRequest(school: EditableAdminSchool): UpdateSchoolAccountRequest {
  const request: UpdateSchoolAccountRequest = {};
  const email = school.email.update();
  if (email !== undefined) request.email = email;
  const schoolName = school.schoolName.update();
  if (schoolName !== undefined) request.school_name = schoolName;
  const location = school.location.update();
  if (location !== undefined) request.location = location;
  const description = school.description.update();
  if (description !== undefined) request.description = description;
  const profileImage = school.profileImage.update();
  if (profileImage !== undefined) request.profile_image = profileImage;
  const website = school.website.update();
  if (website !== undefined) request.website = website;
  const organizationType = school.organizationType.update();
  if (organizationType !== undefined) request.organization_type = organizationType;
  return request;
}

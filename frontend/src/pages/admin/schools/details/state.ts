// One school: its fields, its account and its members.
//
// Consumers: school-details and its parts. Cases: ../schools.test.tsx.
import type { Account, AccountUser, AdminSchool, InviteSchoolUserFailure, SchoolId, SchoolName, UpdateSchoolAccountRequest } from "../../../../contract/index";
import { createAsyncLoader, type AsyncLoader } from "../../../../lib/async-loader";
import { createEditableField, createNullableEditableField, type EditableField } from "../../../../lib/editable-field";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import { trim } from "../../../../lib/trim";
import { createTasks, type Tasks } from "../../tasks";
import { nameChange, type SchoolNameState } from "./school-name/state";

/** What the section of the members shows above their table. */
export type CurrentAction = "Viewing" | "AddUsers" | { readonly failures: readonly InviteSchoolUserFailure[] };

export interface SchoolDetailsState {
  readonly schoolId: SchoolId;
  /** null until the first answer. */
  readonly school: Mutable<EditableAdminSchool | null>;
  /** Why there is no school. */
  readonly problem: Mutable<"NotFound" | "Failed" | null>;
  readonly account: Mutable<Account | null>;
  readonly users: Mutable<readonly AccountUser[]>;
  readonly currentAction: Mutable<CurrentAction>;
  /** The addresses typed to be added; they stay when that fails. */
  readonly addresses: Mutable<string>;
  /** The internal name editor, in place of the form. */
  readonly editingName: Mutable<SchoolNameState | null>;
  /** Reads the school. */
  readonly loader: AsyncLoader;
  /** Changes it. */
  readonly tasks: Tasks;
}

export function createSchoolDetailsState(schoolId: SchoolId): SchoolDetailsState {
  return {
    schoolId,
    school: createMutable<EditableAdminSchool | null>(null),
    problem: createMutable<"NotFound" | "Failed" | null>(null),
    account: createMutable<Account | null>(null),
    users: createMutable<readonly AccountUser[]>([]),
    currentAction: createMutable<CurrentAction>("Viewing"),
    addresses: createMutable(""),
    editingName: createMutable<SchoolNameState | null>(null),
    loader: createAsyncLoader(),
    tasks: createTasks(),
  };
}

export interface EditableAdminSchool {
  readonly id: SchoolId;
  readonly internalSchoolName: SchoolName | null;
  readonly verified: boolean;
  readonly schoolName: EditableField<string>;
  readonly email: EditableField<string>;
  readonly description: EditableField<string | null>;
  readonly website: EditableField<string | null>;
  readonly organizationType: EditableField<string | null>;
}

export function adminSchoolToEditableAdminSchool(school: AdminSchool): EditableAdminSchool {
  return {
    id: school.id,
    internalSchoolName: school.internal_school_name ?? null,
    verified: school.verified,
    schoolName: createEditableField(school.school_name),
    email: createEditableField(school.email),
    description: createNullableEditableField(school.description),
    website: createNullableEditableField(school.website),
    organizationType: createNullableEditableField(school.organization_type),
  };
}

/** The tracked read. */
export function isSchoolChanged(school: EditableAdminSchool): boolean {
  const { schoolName, email, description, website, organizationType } = school;
  return [schoolName, email, description, website, organizationType].some((field) => field.changedSignal());
}

/** `school` with what is typed as what the server has. */
export function savedSchool(school: EditableAdminSchool): EditableAdminSchool {
  return {
    ...school,
    schoolName: createEditableField(school.schoolName.get()),
    email: createEditableField(school.email.get()),
    description: createNullableEditableField(school.description.get()),
    website: createNullableEditableField(school.website.get()),
    organizationType: createNullableEditableField(school.organizationType.get()),
  };
}

/** Whether leaving the school would lose something: a field, its internal name, or addresses to add. */
export function isUnsaved({ school, editingName, currentAction, addresses }: SchoolDetailsState): boolean {
  const [fields, name] = [school.get(), editingName.get()];
  return (fields !== null && isSchoolChanged(fields)) || (name !== null && nameChange(name) !== null) || (currentAction.get() === "AddUsers" && trim(addresses.get()) !== "");
}

/** Only what was changed; null empties a field. */
export function editableAdminSchoolToRequest(school: EditableAdminSchool): UpdateSchoolAccountRequest {
  const request: UpdateSchoolAccountRequest = {};
  const email = school.email.update();
  if (email !== undefined) request.email = email;
  const schoolName = school.schoolName.update();
  if (schoolName !== undefined) request.school_name = schoolName;
  const description = school.description.update();
  if (description !== undefined) request.description = description;
  const website = school.website.update();
  if (website !== undefined) request.website = website;
  const organizationType = school.organizationType.update();
  if (organizationType !== undefined) request.organization_type = organizationType;
  return request;
}

// The fields of a school (frontend/apps/crates/entry/admin/src/schools/details/dom.rs:117-216).
//
// Consumers: school-details. Cases: ../schools.test.tsx.
import type { JSX } from "@solidjs/web";
import { onCapture } from "../../../../lib/listen";
import { InputWrapper } from "../../../../ui/input-wrapper/input-wrapper";
import { boundValue } from "../../tables/bound-field";
import type { EditableAdminSchool } from "./state";
import { trim } from "../../../../lib/trim";

const STR_INTERNAL_NAME = "Internal School name";
const STR_NAME = "School name";
const STR_EMAIL = "Contact email";
const STR_DESCRIPTION = "Description";
const STR_WEBSITE = "Website";
const STR_ORGANIZATION_TYPE = "Organization type";

export interface SchoolFormProps {
  school: EditableAdminSchool;
}

/** A field is taken over, without the spaces at its ends, when it is left (the change event). */
export function SchoolForm(props: SchoolFormProps): JSX.Element {
  const { school } = props;
  const orNull = (text: string): string | null => (text === "" ? null : text);
  const description = fieldRefs(() => school.description.signal() ?? "", (text) => school.description.set(orNull(text)));
  return (
    <>
      <InputWrapper label={STR_INTERNAL_NAME}>
        <input type="text" disabled value={school.internalSchoolName?.name ?? ""} />
      </InputWrapper>
      <TextField label={STR_NAME} value={school.schoolName.signal} onChange={(text) => school.schoolName.set(text)} />
      <TextField label={STR_EMAIL} value={school.email.signal} onChange={(text) => school.email.set(text)} />
      <InputWrapper label={STR_DESCRIPTION}>
        <textarea ref={description} />
      </InputWrapper>
      <TextField label={STR_WEBSITE} value={() => school.website.signal() ?? ""} onChange={(text) => school.website.set(orNull(text))} />
      <TextField label={STR_ORGANIZATION_TYPE} value={() => school.organizationType.signal() ?? ""} onChange={(text) => school.organizationType.set(orNull(text))} />
    </>
  );
}

type TextControl = HTMLInputElement | HTMLTextAreaElement;

/** Call in a component body. */
function fieldRefs(value: () => string, onChange: (text: string) => void): ((element: TextControl) => void)[] {
  let field: TextControl | undefined;
  const attach = (element: TextControl): void => {
    field = element;
  };
  return [attach, boundValue(value), onCapture("change", () => onChange(trim(field?.value ?? "")))];
}

function TextField(props: { label: string; value: () => string; onChange: (text: string) => void }): JSX.Element {
  const refs = fieldRefs(props.value, props.onChange);
  return (
    <InputWrapper label={props.label}>
      <input type="text" ref={refs} />
    </InputWrapper>
  );
}

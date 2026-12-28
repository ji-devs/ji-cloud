// The fields of a school.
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

/** A field counts as typed, so that "Save school" can be clicked straight from it; it loses the spaces at its ends when it is left. */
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
  const read = (): string => field?.value ?? "";
  return [attach, boundValue(value), onCapture("input", () => onChange(read())), onCapture("change", () => onChange(trim(read())))];
}

function TextField(props: { label: string; value: () => string; onChange: (text: string) => void }): JSX.Element {
  const refs = fieldRefs(props.value, props.onChange);
  return (
    <InputWrapper label={props.label}>
      <input type="text" ref={refs} />
    </InputWrapper>
  );
}

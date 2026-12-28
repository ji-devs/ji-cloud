// "Upload my list": the button above a word list that fills it from a text file.
//
// Owns: render of components/src/lists/upload/mod.rs:96-135, for the `upload` place of the two list frames.
// Consumers: ui/lists/single/single-list.tsx, ui/lists/dual/dual-list.tsx.
// Cases: ../lists.test.tsx.
import type { JSX } from "@solidjs/web";
import { onCapture } from "../../../lib/listen";
import { ButtonRect } from "../../button-rect/button-rect";
import { FaIcon } from "../../fa-icon/fa-icon";

const STR_UPLOAD = "Upload my list";

export function UploadButton(props: { onFile: (file: File) => void }): JSX.Element {
  let input: HTMLInputElement | undefined;
  const onChange = (): void => {
    const file = input?.files?.[0];
    if (file !== undefined) props.onFile(file);
    // The same file chosen again is a change too.
    if (input !== undefined) input.value = "";
  };
  return (
    <div data-slot="upload">
      <input
        ref={[(element) => (input = element), onCapture("change", onChange)]}
        style={{ display: "none" }}
        type="file"
        accept=".txt,.csv,.tsv,text/plain,text/csv"
        data-testid="cards.uploadListInput"
      />
      <ButtonRect
        kind="outline"
        color="blue"
        size="regular"
        testId="cards.uploadList"
        host={{ style: { "background-color": "var(--white)" }, ref: onCapture("click", () => input?.click()) }}
      >
        <FaIcon icon="fa-light fa-arrow-up-from-bracket" />
        {STR_UPLOAD}
      </ButtonRect>
    </div>
  );
}

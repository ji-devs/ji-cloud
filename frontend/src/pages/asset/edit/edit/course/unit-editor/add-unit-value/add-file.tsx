// The upload of a unit's file: an image, a sound or a PDF
// (frontend/apps/crates/entry/asset/edit/src/edit/course/unit_editor/add_unit_value/add_file).
// Consumer: add-unit-value.tsx. Cases: ../unit-editor.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { Client, Result } from "../../../../../../../contract/index";
import type { AsyncLoader } from "../../../../../../../lib/async-loader";
import { uploadAudio } from "../../../../../../../lib/audio-upload";
import { unwrapJi } from "../../../../../../../lib/crash";
import { uploadUserImage } from "../../../../../../../lib/image-upload";
import type { UploadFailure } from "../../../../../../../lib/media-upload";
import { uploadPdf } from "../../../../../../../lib/pdf-upload";
import { FileInput } from "../../../../../../../ui/file-input/file-input";
import { ProgressBar } from "../../../../../../../ui/progress-bar/progress-bar";
import { error } from "../../../../../../../ui/toasts/toasts";
import type { UnitEditorState, UnitFile } from "../state";

const STR_ERROR_MSG_TYPE = "Oh no! We don't accept that type of file. We accept all image, audio and PDF files.";
const STR_ERROR_MSG_SIZE = "Oh no! This file is too heavy. Maximum file size: 5 MB.";
const STR_UPLOAD_FAILED = "The file couldn’t be uploaded. Please try again.";

const MIME_START_IMAGE = "image/";
const MIME_START_AUDIO = "audio/";
const MIME_PDF = "application/pdf";

function uploaded(result: Result<string, UploadFailure>, content: (id: string) => UnitFile): UnitFile | undefined {
  if (result.ok) return content(result.value);
  // A file that is too large has been told already.
  if (result.error === "Other") error(STR_UPLOAD_FAILED);
  return undefined;
}

/** undefined after a failed upload, which has been told. */
async function uploadFile(file: File, client: Client): Promise<UnitFile | undefined> {
  if (file.type === MIME_PDF) return uploaded(await uploadPdf(file, null, client), (pdfId) => ({ pdfId }));
  if (file.type.startsWith(MIME_START_IMAGE)) return uploaded(await uploadUserImage("Sticker", file, null, client), (imageId) => ({ imageId }));
  if (file.type.startsWith(MIME_START_AUDIO)) return uploaded(await uploadAudio(file, null, client), (audioId) => ({ audioId }));
  return unwrapJi<UnitFile>(undefined);
}

export interface AddFileProps {
  /** Both read once. */
  readonly state: UnitEditorState;
  readonly loader: AsyncLoader;
}

export function AddFile(props: AddFileProps): JSX.Element {
  const { state, loader } = props;
  const save = (file: File): void =>
    loader.load(async (run, client) => {
      const content = await run(uploadFile(file, client));
      if (content !== undefined) state.value.set({ kind: "file", file: content });
    });
  return (
    <div data-slot="file-input">
      <FileInput
        accept="image/*,audio/*,application/pdf"
        errorMsgType={STR_ERROR_MSG_TYPE}
        errorMsgSize={STR_ERROR_MSG_SIZE}
        testId="unitEditor.file"
        onChange={(file) => {
          if (file !== undefined) save(file);
        }}
        host={{ "data-slot": "input-file" }}
      />
      <Show when={loader.isLoading()} fallback={<div />}>
        <div>
          <ProgressBar progress="infinite" />
        </div>
      </Show>
    </div>
  );
}

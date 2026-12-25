// The upload of a unit's file: an image, a sound or a PDF
// (frontend/apps/crates/entry/asset/edit/src/edit/course/unit_editor/add_unit_value/add_file).
// Consumer: add-unit-value.tsx. Cases: ../unit-editor.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { Client, Result } from "../../../../../../../contract/index";
import type { AsyncLoader } from "../../../../../../../lib/async-loader";
import { uploadAudio } from "../../../../../../../lib/audio-upload";
import { unwrapJi, unwrapOkJi } from "../../../../../../../lib/crash";
import { uploadUserImage } from "../../../../../../../lib/image-upload";
import type { UploadFailure } from "../../../../../../../lib/media-upload";
import { uploadPdf } from "../../../../../../../lib/pdf-upload";
import { FileInput } from "../../../../../../../ui/file-input/file-input";
import { ProgressBar } from "../../../../../../../ui/progress-bar/progress-bar";
import type { UnitEditorState, UnitFile } from "../state";

const STR_ERROR_MSG_TYPE = "Oh no! We don't accept that type of file. We accept all image, audio and PDF files.";
const STR_ERROR_MSG_SIZE = "Oh no! This file is too heavy. Maximum file size: 5 MB.";

const MIME_START_IMAGE = "image/";
const MIME_START_AUDIO = "audio/";
const MIME_PDF = "application/pdf";

function ok<T>(result: Result<T, UploadFailure>): T {
  return unwrapOkJi(result);
}

async function uploadFile(file: File, client: Client): Promise<UnitFile> {
  if (file.type === MIME_PDF) return { pdfId: ok(await uploadPdf(file, null, client)) };
  if (file.type.startsWith(MIME_START_IMAGE)) return { imageId: ok(await uploadUserImage("Sticker", file, null, client)) };
  if (file.type.startsWith(MIME_START_AUDIO)) return { audioId: ok(await uploadAudio(file, null, client)) };
  return unwrapJi<UnitFile>(undefined);
}

export interface AddFileProps {
  /** Both read once. */
  readonly state: UnitEditorState;
  readonly loader: AsyncLoader;
}

export function AddFile(props: AddFileProps): JSX.Element {
  const { state, loader } = props;
  // Legacy behavior: a failed upload crashes the page, and the bar goes on
  // (frontend/apps/crates/entry/asset/edit/src/edit/course/unit_editor/add_unit_value/add_file/actions.rs:32,
  // PB-T108-course-unit-upload-crash).
  const save = (file: File): void =>
    loader.load(async (run, client) => {
      state.value.set({ kind: "file", file: await run(uploadFile(file, client)) });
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

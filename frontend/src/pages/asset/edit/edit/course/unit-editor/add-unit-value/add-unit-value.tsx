// The field for the content of a unit: a video link, a link, or a file
// (frontend/apps/crates/entry/asset/edit/src/edit/course/unit_editor/add_unit_value/{dom,state}.rs).
// Consumer: ../unit-editor.tsx. Cases: ../unit-editor.test.tsx.
//
// Every new content, also one that this field itself gave, makes the field again.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { getLink } from "../../../../../../../lib/asset";
import type { AsyncLoader } from "../../../../../../../lib/async-loader";
import { onCapture } from "../../../../../../../lib/listen";
import { FaButton } from "../../../../../../../ui/fa-button/fa-button";
import type { UnitEditorState, UnitValue } from "../state";
import { AddFile } from "./add-file";
import { AddLink } from "./add-link";
import { AddVideo } from "./add-video/add-video";
import { UnitEditValueFile } from "./unit-edit-value-file";

export interface AddUnitValueProps {
  /** Read once. */
  readonly state: UnitEditorState;
}

export function AddUnitValue(props: AddUnitValueProps): JSX.Element {
  const { state } = props;
  // It outlives the fields, so an upload goes on when another kind of content is chosen, and then replaces the choice.
  const loader = state.editor.deps.createLoader();
  return (
    <div data-slot="body-input">
      <Show when={state.value.signal()} keyed>
        {(value) => <div>{field(state, loader, value)}</div>}
      </Show>
    </div>
  );
}

function field(state: UnitEditorState, loader: AsyncLoader, value: UnitValue): JSX.Element {
  if (value.kind === "link") return <AddLink state={state} loader={loader} link={value.link} />;
  if (value.kind === "video") return <AddVideo state={state} video={value.video} />;
  if (value.file === null) return <AddFile state={state} loader={loader} />;
  const href = getLink(value.file);
  return (
    <UnitEditValueFile
      label={fileName(href)}
      href={href}
      deleteButton={
        <FaButton
          icon="fa-light fa-trash-can"
          host={{ "data-slot": "delete", ref: onCapture("click", () => state.value.set({ kind: "file", file: null })) }}
        />
      }
    />
  );
}

/** Path::file_name of the file's address. */
function fileName(url: string): string {
  return url.split("/").findLast((part) => part !== "") ?? "";
}

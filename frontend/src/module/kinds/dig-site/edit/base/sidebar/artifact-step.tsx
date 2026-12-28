// The second step's sidebar: the look, the name, the information and the recording of the chosen artifact.
//
// Consumers: ./sidebar.tsx. Cases: ../../editor.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import type { Audio, DigSiteArtifact } from "../../../../../../contract/index";
import { onCapture } from "../../../../../../lib/listen";
import { DIG_SITE_SET_SIZE } from "../../../../../../lib/module-body/dig-site";
import { createMutable } from "../../../../../../lib/mutable";
import { routedOnCleanup } from "../../../../../../lib/routed";
import { ButtonRect } from "../../../../../../ui/button-rect/button-rect";
import type { SidebarState } from "../../../../../groups/design/edit/kind/base/sidebar/state";
import { ModuleSidebarBody } from "../../../../../shell/edit/components/module-sidebar-body";
import { TextField } from "../../../../../shell/edit/components/text-field";
import { leaveInput } from "../../../../../systems/audio-input/actions";
import { AudioInput } from "../../../../../systems/audio-input/audio-input";
import { createAudioInput } from "../../../../../systems/audio-input/state";
import { ImageSearch } from "../../../../../systems/image-search/image-search";
import { createImageSearch } from "../../../../../systems/image-search/state";
import { ArtifactPicture } from "../../../common/artifact-picture";
import { MODELS, pictureUrl } from "../../../common/models";
import { isUntouched, originalOf } from "../../../common/starter-sets";
import { changeArtifact, removeArtifact, restoreArtifact, type Base } from "../state";
import styles from "./steps.module.css";

const STR_CHANGE_MODEL = "Change 3D model";
const STR_USE_PHOTO = "Use a picture";
const STR_MODELS = "3D models";
const STR_NAME = "Name";
const STR_INFO = "Information";
const STR_INFO_HINT = "What is it, who used it, and where was it found?";
const STR_RECORDING = "Your recording";
const STR_HEARD = "Students hear your recording when they find it.";
const STR_READ = "With no recording, students read the information instead.";
const STR_RESTORE = "Restore the original";
const STR_REMOVE = "Remove from the set";
const STR_FEWEST = `A set has at least ${DIG_SITE_SET_SIZE.min} artifacts.`;

const MAX_NAME = 60;
const MAX_INFO = 1500;
const INFO_ROWS = 8;

type Panel = "models" | "picture";

export function ArtifactStep(props: { readonly sidebar: SidebarState<Base> }): JSX.Element {
  const { base } = untrack(() => props.sidebar);
  return (
    <ModuleSidebarBody>
      <Show when={base.selected.signal()} keyed>
        {(id) => (
          <Show when={base.artifacts.signal().find((artifact) => artifact.id === id)}>{(artifact) => <ArtifactEditor base={base} artifact={artifact()} />}</Show>
        )}
      </Show>
    </ModuleSidebarBody>
  );
}

interface ArtifactEditorProps {
  /** Read once. */
  readonly base: Base;
  /** Another artifact is another editor: its id is read once. */
  readonly artifact: DigSiteArtifact;
}

function ArtifactEditor(props: ArtifactEditorProps): JSX.Element {
  const { base, id } = untrack(() => ({ base: props.base, id: props.artifact.id }));
  const panel = createMutable<Panel | undefined>(undefined);
  const toggle = (kind: Panel): void => panel.set(panel.get() === kind ? undefined : kind);
  const change = (values: Partial<DigSiteArtifact>, isSmall?: boolean): void => changeArtifact(base, id, values, isSmall);
  return (
    <div class={styles["step"]} data-testid="digSite.artifactEditor">
      <div class={styles["look"]}>
        <span class={styles["lookPicture"]}>
          <ArtifactPicture artifact={props.artifact} class={styles["picture"]} />
        </span>
        <div class={styles["lookButtons"]}>
          <PanelButton label={STR_CHANGE_MODEL} isOpen={panel.signal() === "models"} onClick={() => toggle("models")} />
          <PanelButton label={STR_USE_PHOTO} isOpen={panel.signal() === "picture"} onClick={() => toggle("picture")} />
        </div>
      </div>
      <Show when={panel.signal() === "models"}>
        <div class={styles["models"]} role="group" aria-label={STR_MODELS}>
          <For each={MODELS}>
            {({ name, label }) => (
              <button
                type="button"
                class={styles["model"]}
                aria-label={label}
                title={label}
                aria-pressed={props.artifact.image === null && props.artifact.model === name ? "true" : "false"}
                onClick={() => change({ model: name, image: null })}
              >
                <img src={pictureUrl(name)} alt="" loading="lazy" />
              </button>
            )}
          </For>
        </div>
      </Show>
      <Show when={panel.signal() === "picture"}>
        <PicturePanel base={base} id={id} />
      </Show>
      <TextField label={STR_NAME} max={MAX_NAME} testId="digSite.artifactName" value={props.artifact.name} onText={(name, isSmall) => change({ name }, isSmall)} />
      <TextField label={STR_INFO} placeholder={STR_INFO_HINT} max={MAX_INFO} rows={INFO_ROWS} testId="digSite.artifactInfo" value={props.artifact.info} onText={(info, isSmall) => change({ info }, isSmall)} />
      <section aria-label={STR_RECORDING}>
        <h3 class={styles["heading"]}>{STR_RECORDING}</h3>
        <Recording base={base} id={id} />
        <p class={styles["note"]}>{props.artifact.audio === null ? STR_READ : STR_HEARD}</p>
      </section>
      <div class={styles["actions"]}>
        <Show when={originalOf(id) !== undefined && !isUntouched(props.artifact)}>
          <ButtonRect kind="text" color="blue" testId="digSite.restore" host={{ ref: onCapture("click", () => restoreArtifact(base, id)) }}>
            {STR_RESTORE}
          </ButtonRect>
        </Show>
        <Show when={base.artifacts.signal().length > DIG_SITE_SET_SIZE.min} fallback={<p class={styles["note"]}>{STR_FEWEST}</p>}>
          <ButtonRect kind="text" color="blue" testId="digSite.remove" host={{ ref: onCapture("click", () => removeArtifact(base, id)) }}>
            {STR_REMOVE}
          </ButtonRect>
        </Show>
      </div>
    </div>
  );
}

function PanelButton(props: { readonly label: string; readonly isOpen: boolean; readonly onClick: () => void }): JSX.Element {
  return (
    <button type="button" class={styles["panelButton"]} aria-expanded={props.isOpen ? "true" : "false"} onClick={() => props.onClick()}>
      {props.label}
    </button>
  );
}

interface PanelProps {
  /** Read once. */
  readonly base: Base;
  readonly id: string;
}

function PicturePanel(props: PanelProps): JSX.Element {
  const { base, id } = untrack(() => ({ base: props.base, id: props.id }));
  const search = createImageSearch(
    { kind: "Sticker" },
    {
      onSelect: (image) => {
        if (image !== null) changeArtifact(base, id, { image, model: null });
      },
    },
  );
  return <ImageSearch state={search} />;
}

function Recording(props: PanelProps): JSX.Element {
  const { base, id } = untrack(() => ({ base: props.base, id: props.id }));
  const setAudio = (audio: Audio | null): void => changeArtifact(base, id, { audio });
  const input = createAudioInput({
    extAudio: () => base.artifacts.signal().find((artifact) => artifact.id === id)?.audio,
    onAdd: setAudio,
    onDelete: () => setAudio(null),
  });
  routedOnCleanup(() => leaveInput(input));
  return <AudioInput state={input} />;
}

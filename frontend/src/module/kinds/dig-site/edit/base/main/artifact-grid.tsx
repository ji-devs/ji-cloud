// The second step: the whole set. A click on an artifact opens it in the sidebar.
//
// Consumers: ./main.tsx. Cases: ../../editor.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import type { DigSiteArtifact } from "../../../../../../contract/index";
import { DIG_SITE_SET_SIZE, isDigSiteArtifactComplete } from "../../../../../../lib/module-body/dig-site";
import { DIR_AUTO } from "../../../../../../ui/direction";
import { ArtifactPicture } from "../../../common/artifact-picture";
import { addArtifact, select, type Base } from "../state";
import styles from "./main.module.css";
import { UnfinishedNote } from "./unfinished-note";

const STR_NO_NAME = "No name yet";
const STR_VOICE = "Your voice";
const STR_TEXT = "Text only";
const STR_NEEDS_NAME = "Needs a name";
const STR_NEEDS_INFO = "Needs information";
const STR_ADD = "Add an artifact";
const STR_FULL = `${DIG_SITE_SET_SIZE.max} is the most in a set.`;

interface Status {
  readonly kind: "voice" | "text" | "needs";
  readonly text: string;
}

function statusOf(artifact: DigSiteArtifact): Status {
  if (!isDigSiteArtifactComplete(artifact)) return { kind: "needs", text: artifact.name.trim() === "" ? STR_NEEDS_NAME : STR_NEEDS_INFO };
  return artifact.audio === null ? { kind: "text", text: STR_TEXT } : { kind: "voice", text: STR_VOICE };
}

export function ArtifactGrid(props: { readonly base: Base }): JSX.Element {
  const base = untrack(() => props.base);
  const { artifacts, period, selected } = base;
  return (
    <>
      <h2 class={styles["title"]} dir={DIR_AUTO}>
        {period.signal().name}
      </h2>
      <UnfinishedNote base={base} />
      <div class={styles["artifacts"]}>
        <For each={artifacts.signal()} keyed={({ id }) => id}>
          {(artifact) => (
            <button
              type="button"
              class={styles["artifact"]}
              aria-pressed={selected.signal() === artifact().id ? "true" : "false"}
              data-testid="digSite.artifact"
              onClick={() => select(base, artifact().id)}
            >
              <span class={styles["artifactPicture"]}>
                <ArtifactPicture artifact={artifact()} class={styles["picture"]} />
              </span>
              <span class={styles["artifactName"]} dir={DIR_AUTO}>
                {artifact().name.trim() || STR_NO_NAME}
              </span>
              <span class={styles["status"]} data-status={statusOf(artifact()).kind}>
                {statusOf(artifact()).text}
              </span>
            </button>
          )}
        </For>
        <Show when={artifacts.signal().length < DIG_SITE_SET_SIZE.max}>
          <button type="button" class={styles["add"]} data-testid="digSite.add" onClick={() => addArtifact(base)}>
            <span aria-hidden="true">+</span>
            {STR_ADD}
          </button>
        </Show>
      </div>
      <Show when={artifacts.signal().length >= DIG_SITE_SET_SIZE.max}>
        <p class={styles["text"]}>{STR_FULL}</p>
      </Show>
    </>
  );
}

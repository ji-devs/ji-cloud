// What an artifact looks like, as a picture: the teacher's photo, or that of its 3D model.
//
// The name is always beside it, so it says nothing to a screen reader.
// Consumers: ../edit, ../play. Cases: ../edit/editor.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { DigSiteArtifact, MediaLibrary } from "../../../../contract/index";
import { ImgJi } from "../../../../ui/img-ji/img-ji";
import { modelNamed, pictureUrl } from "./models";

const LIBRARY_ID = { Global: "global", User: "user", Web: "web" } as const satisfies Record<MediaLibrary, string>;

export interface ArtifactPictureProps {
  readonly artifact: Pick<DigSiteArtifact, "image" | "model">;
  readonly class: string | undefined;
}

export function ArtifactPicture(props: ArtifactPictureProps): JSX.Element {
  return (
    <Show when={props.artifact.image} fallback={<img class={props.class} src={pictureUrl(modelNamed(props.artifact.model))} alt="" draggable={false} />}>
      {(image) => <ImgJi id={image().id} lib={LIBRARY_ID[image().lib]} kind={image().kind} host={{ class: props.class }} />}
    </Show>
  );
}

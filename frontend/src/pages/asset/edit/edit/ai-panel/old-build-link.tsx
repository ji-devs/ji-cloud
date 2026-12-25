// An old link to a build, /asset/edit/ai-creator/job/<id>: opens the editor of its JIG, which resumes the build, or the gallery
// when there is no such build (render_old_job, frontend/apps/crates/entry/asset/edit/src/edit/ai_panel.rs:303-313).
// Consumer: ../../router.tsx. Cases: ai-panel.test.tsx.
import type { JSX } from "@solidjs/web";
import type { AiCreatorJobId } from "../../../../../contract/index";
import { routedOnCleanup, routedOnSettled } from "../../../../../lib/routed";
import { replaceWith } from "../../../../../lib/routes";
import { WindowLoaderBlock } from "../../../../../ui/window-loader-block/window-loader-block";
import { jigOfBuild } from "../../ai-creator/building";

/** `jobId` is read once. */
export function OldBuildLink(props: { readonly jobId: AiCreatorJobId }): JSX.Element {
  const { jobId } = props;
  let isGone = false;
  routedOnCleanup(() => {
    isGone = true;
  });
  const open = async (): Promise<void> => {
    const jigId = await jigOfBuild(jobId);
    if (isGone) return;
    replaceWith({ Asset: jigId === undefined ? "JigGallery" : { Edit: { Jig: [jigId, "AiCreator"] } } });
  };
  routedOnSettled(() => void open());
  return <WindowLoaderBlock visible />;
}

// Creates the image record and uploads the file (admin/src/images/add/actions.rs). Consumer: add.tsx. Cases:
// add.test.tsx.
import type { ImageCreateRequest } from "../../../../contract/index";
import { expectOkJi } from "../../../../lib/crash";
import { uploadImage } from "../../../../lib/image-upload";
import { goToUrl, routeToString } from "../../../../lib/routes";
import { logError, logInfo } from "../log";
import type { AddState } from "./state";

export type ImageKind = "sticker" | "canvas";

export function setKind(state: AddState, kind: ImageKind): void {
  state.size = kind === "sticker" ? "Sticker" : "Canvas";
}

export function addFile(state: AddState, file: File): void {
  state.loader.load(async (run, client) => {
    const { size } = state;
    // Legacy behavior: nothing on the page says why nothing happens (add/actions.rs:29-32, PB-Q-admin-media-01).
    if (file.type === "image/gif" && size !== "Sticker") {
      logError("GIF uploads are only supported for sticker images");
      return;
    }
    // Legacy behavior: a failure here is a crash (add/actions.rs:34, PB-Q-admin-media-03).
    const meta = expectOkJi(await run(client.noAuth("meta.Get", {})), "couldn't get meta response!");
    const request: ImageCreateRequest = {
      name: "",
      description: "",
      is_premium: false,
      publish_at: null,
      tags: [],
      styles: [],
      age_ranges: meta.age_ranges.map(({ id }) => id),
      affiliations: meta.affiliations.map(({ id }) => id),
      categories: [],
      size,
    };
    const created = await run(client.withAuth("image.Create", {}, request));
    if (!created.ok) {
      logError("error creating image id!");
      return;
    }
    const { id } = created.value;
    // Legacy behavior: the record stays without a picture when the upload fails (add/actions.rs:61-76, PB-Q-admin-media-02).
    const uploaded = await run(uploadImage(id, "Global", file, null, client));
    if (uploaded.ok) goToUrl(routeToString({ Admin: { ImageMeta: [id, true] } }));
    else if (uploaded.error === "Aborted") logInfo("aborted!");
    else logError(`got error! ${uploaded.error}`);
  });
}

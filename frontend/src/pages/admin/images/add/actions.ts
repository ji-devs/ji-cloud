// Creates the image record and uploads the file (admin/src/images/add/actions.rs). Consumer: add.tsx. Cases:
// add.test.tsx.
import type { ImageCreateRequest } from "../../../../contract/index";
import { uploadImage } from "../../../../lib/image-upload";
import { goToUrl, routeToString } from "../../../../lib/routes";
import { error, toastOnErr } from "../../../../ui/toasts/toasts";
import type { AddState } from "./state";

const STR_GIF_CANVAS = "A GIF can only be added as a sticker.";
const STR_NOT_A_PICTURE = "Only a picture can be added here.";
const STR_NOT_UPLOADED = "The picture couldn’t be uploaded. Please try again.";

export type ImageKind = "sticker" | "canvas";

export function setKind(state: AddState, kind: ImageKind): void {
  state.size = kind === "sticker" ? "Sticker" : "Canvas";
}

export function addFile(state: AddState, file: File): void {
  state.loader.load(async (run, client) => {
    const { size } = state;
    // A dropped file can be of any type.
    if (!file.type.startsWith("image/")) {
      error(STR_NOT_A_PICTURE);
      return;
    }
    if (file.type === "image/gif" && size !== "Sticker") {
      error(STR_GIF_CANVAS);
      return;
    }
    const meta = toastOnErr(await run(client.noAuth("meta.Get", {})));
    if (!meta.ok) return;
    const request: ImageCreateRequest = {
      name: "",
      description: "",
      is_premium: false,
      publish_at: null,
      tags: [],
      styles: [],
      age_ranges: meta.value.age_ranges.map(({ id }) => id),
      affiliations: meta.value.affiliations.map(({ id }) => id),
      categories: [],
      size,
    };
    const created = toastOnErr(await run(client.withAuth("image.Create", {}, request)));
    if (!created.ok) return;
    const { id } = created.value;
    const uploaded = await run(uploadImage(id, "Global", file, null, client));
    if (uploaded.ok) {
      goToUrl(routeToString({ Admin: { ImageMeta: [id, true] } }));
      return;
    }
    // Too large has said so already.
    if (uploaded.error !== "TooLarge") error(STR_NOT_UPLOADED);
    // An image without a picture is no use to anybody.
    await run(client.withAuth("image.Delete", { image_id: id }));
  });
}

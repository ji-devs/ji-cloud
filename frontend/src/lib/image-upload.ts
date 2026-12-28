// Image uploads (frontend/apps/crates/components/src/image/upload.rs).
//
// Owns: the two upload requests of an image and their outcome. The bytes go straight to the API as the request
// body; the size limit is the server's (413). Consumers: module/systems/image-search, the profile image, admin images.
// Cases: image-upload.test.ts.
import { type Client, type ImageId, type ImageSize, type MediaLibrary, type Result } from "../contract/index";
import { api } from "./api";
import { panic } from "./crash";
import { readUpload, type UploadFailure } from "./media-upload";

const STR_IMAGE_TOO_LARGE = (mb: number): string => `This picture is too large. A picture can have up to ${mb} MB.`;
export const STR_NOT_AN_IMAGE = "This file isn’t an image. Please choose a JPG, PNG or GIF file.";

/** A file whose type the browser does not know may still be an image: the server finds out. */
export const isMaybeImage = (file: File): boolean => file.type === "" || file.type.startsWith("image/");

type UploadClient = Pick<Client, "uploadFileWithAuthAbortable">;

/** upload_image: puts the file of an image that already has an id. */
export async function uploadImage(id: ImageId, lib: MediaLibrary, file: File, signal: AbortSignal | null, client: UploadClient = api): Promise<Result<null, UploadFailure>> {
  let answer;
  switch (lib) {
    case "Global":
      answer = await client.uploadFileWithAuthAbortable("image.Upload", { image_id: id }, file, undefined, signal);
      break;
    case "User":
      answer = await client.uploadFileWithAuthAbortable("image.user.Upload", { image_id: id }, file, undefined, signal);
      break;
    case "Web":
      return panic("Cannot upload images other than to global or user library!");
  }
  const result = await readUpload(answer, "pictureMb", STR_IMAGE_TOO_LARGE);
  return result.ok ? { ok: true, value: null } : result;
}

/** upload_user_image: creates a user image from the file, in one request; the size it is stored in and the name of the file go in the query string. */
export async function uploadUserImage(size: ImageSize | "Background", file: File, signal: AbortSignal | null, client: UploadClient = api): Promise<Result<ImageId, UploadFailure>> {
  const answer = await client.uploadFileWithAuthAbortable("image.user.Create", {}, file, { ...(size === "Background" ? { size: "Sticker", background: true } : { size }), name: file.name }, signal);
  const result = await readUpload(answer, "pictureMb", STR_IMAGE_TOO_LARGE);
  return result.ok ? { ok: true, value: result.value.id } : result;
}

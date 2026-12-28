// Saves what changed of an image, and nothing else. Consumers: images/meta, image-table.
import type { Client, ImageId, ImageUpdateRequest } from "../../../contract/index";
import { error, fetchErrorMessage } from "../../../ui/toasts/toasts";

const STR_NOT_SAVED = "This change wasn’t saved.";

const NO_CHANGE: ImageUpdateRequest = {
  name: null,
  description: null,
  is_premium: null,
  styles: null,
  age_ranges: null,
  affiliations: null,
  categories: null,
  tags: null,
};

export type ImageChange = Partial<ImageUpdateRequest>;

const send = (client: Pick<Client, "withAuth">, id: ImageId, change: ImageChange) => client.withAuth("image.UpdateMetadata", { image_id: id }, { ...NO_CHANGE, ...change });

/** Whether it worked. */
export const saveImage = async (client: Pick<Client, "withAuth">, id: ImageId, change: ImageChange): Promise<boolean> => (await send(client, id, change)).ok;

/** The same, with a message when it failed. */
export async function saveImageOrTell(client: Pick<Client, "withAuth">, id: ImageId, change: ImageChange): Promise<boolean> {
  const answer = await send(client, id, change);
  if (!answer.ok) error(`${STR_NOT_SAVED} ${fetchErrorMessage(answer.error)}`);
  return answer.ok;
}

// The dates of the image, asked for when the summary opens and after each change. Consumer: summary.tsx.
import type { LoaderTask } from "../../../../../../lib/async-loader";
import type { Mutable } from "../../../../../../lib/mutable";
import { rfc2822 } from "./dates";

const STR_UNPUBLISHED = "Unpublished";
const STR_NEVER_UPDATED = "Never updated";

export interface DateTimeStrings {
  readonly publish: string;
  readonly created: string;
  readonly updated: string;
}

export const loadDateTimeStrings = (imageId: string, strings: Mutable<DateTimeStrings | "failed" | null>): LoaderTask => async (run, client) => {
  const answer = await run(client.withAuth("image.Get", { image_id: imageId }));
  if (!answer.ok) {
    strings.set("failed");
    return;
  }
  const { metadata } = answer.value;
  strings.set({
    publish: metadata.publish_at === null ? STR_UNPUBLISHED : rfc2822(metadata.publish_at),
    created: rfc2822(metadata.created_at),
    updated: metadata.updated_at === null ? STR_NEVER_UPDATED : rfc2822(metadata.updated_at),
  });
};

// The dates of the image, asked for again each time the summary opens (admin/src/images/meta/sections/summary/actions.rs).
// Consumer: summary.tsx.
//
// Legacy behavior: they are asked for once, so a publish or a new name while the summary is open does not change them
// (summary/dom.rs:22,41-43, PB-Q-admin-media-21), and a failed request is a crash (summary/actions.rs:16-18,
// PB-Q-admin-media-22).
import type { LoaderTask } from "../../../../../../lib/async-loader";
import { unwrapOkJi } from "../../../../../../lib/crash";
import type { Mutable } from "../../../../../../lib/mutable";
import { rfc2822 } from "./dates";

const STR_UNPUBLISHED = "Unpublished";
const STR_NEVER_UPDATED = "Never updated";

export interface DateTimeStrings {
  readonly publish: string;
  readonly created: string;
  readonly updated: string;
}

export const loadDateTimeStrings = (imageId: string, strings: Mutable<DateTimeStrings | null>): LoaderTask => async (run, client) => {
  const { metadata } = unwrapOkJi(await run(client.withAuth("image.Get", { image_id: imageId })));
  strings.set({
    publish: metadata.publish_at === null ? STR_UNPUBLISHED : rfc2822(metadata.publish_at),
    created: rfc2822(metadata.created_at),
    updated: metadata.updated_at === null ? STR_NEVER_UPDATED : rfc2822(metadata.updated_at),
  });
};

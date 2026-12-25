// Loads the image tags, and makes those of the database the product's own (admin/src/images/tags/actions.rs): missing
// ones are created, names corrected, others deleted. Consumer: tags.tsx. Cases: tags.test.tsx.
import { panic, unwrapOkJi } from "../../../../lib/crash";
import { IMAGE_TAGS, imageTagDisplayName, imageTagFromIndex } from "../../../../module/systems/image-search/tag";
import type { ImageTagsState } from "./state";

export function loadTags({ loader, list }: ImageTagsState): void {
  loader.load(async (run, client) => {
    const answer = await run(client.withAuth("image.tag.List", {}));
    // Legacy behavior: a failed request is a crash (tags/actions.rs:27-29, PB-Q-admin-media-24).
    if (!answer.ok) panic("not yet implemented");
    list.set(answer.value.image_tags);
  });
}

/** Legacy behavior: a failed request is a crash that leaves the sync half done (tags/actions.rs:55,70,99, PB-Q-admin-media-24). */
export function syncAll({ loader, list }: ImageTagsState): void {
  loader.load(async (run, client) => {
    for (const tag of IMAGE_TAGS) {
      const display_name = imageTagDisplayName(tag);
      const current = list.get().find(({ index }) => index === tag);
      if (current === undefined) {
        const created = unwrapOkJi(await run(client.withAuth("image.tag.Create", { i_16: tag }, { display_name })));
        list.update((tags) => [...tags, created]);
      } else if (current.display_name !== display_name) {
        unwrapOkJi(await run(client.withAuth("image.tag.Update", { i_16: tag }, { display_name, index: null })));
        list.update((tags) => tags.map((each) => (each === current ? { index: current.index, display_name } : each)));
      }
    }
    const removed = list.get().filter(({ index }) => imageTagFromIndex(index) === undefined);
    list.update((tags) => tags.filter((each) => !removed.includes(each)));
    for (const { index } of removed) unwrapOkJi(await run(client.withAuth("image.tag.Delete", { i_16: index })));
  });
}

// Loads the image tags, and makes those of the database the product's own (admin/src/images/tags/actions.rs): missing
// ones are created, names corrected, others deleted. Consumer: tags.tsx. Cases: tags.test.tsx.
import type { ImageTagResponse, Result } from "../../../../contract/index";
import { IMAGE_TAGS, imageTagDisplayName, imageTagFromIndex } from "../../../../module/systems/image-search/tag";
import { error, success } from "../../../../ui/toasts/toasts";
import type { ImageTagsState } from "./state";

const STR_NOTHING_TO_SYNC = "The tags are up to date already.";
const STR_SYNCED = "The tags are up to date now.";
const STR_HALF_SYNCED = "Not all tags could be brought up to date. Press SYNC again.";

export function loadTags({ loader, list, isFailed }: ImageTagsState): void {
  loader.load(async (run, client) => {
    const answer = await run(client.withAuth("image.tag.List", {}));
    isFailed.setNeq(!answer.ok);
    list.set(answer.ok ? answer.value.image_tags : null);
  });
}

/** Each step that worked shows in the list. One that is refused does not keep the others from being tried. */
export function syncAll({ loader, list }: ImageTagsState): void {
  loader.load(async (run, client) => {
    const before = list.get();
    if (before === null) return;
    let [changes, failures] = [0, 0];
    const count = <T, E>(answer: Result<T, E>): Result<T, E> => {
      if (answer.ok) changes += 1;
      else failures += 1;
      return answer;
    };
    const update = (take: (tags: readonly ImageTagResponse[]) => ImageTagResponse[]): unknown => list.update((tags) => take(tags ?? []));
    for (const tag of IMAGE_TAGS) {
      const display_name = imageTagDisplayName(tag);
      const current = before.find(({ index }) => index === tag);
      if (current === undefined) {
        const created = count(await run(client.withAuth("image.tag.Create", { i_16: tag }, { display_name })));
        if (created.ok) update((tags) => [...tags, created.value]);
      } else if (current.display_name !== display_name) {
        if (count(await run(client.withAuth("image.tag.Update", { i_16: tag }, { display_name, index: null }))).ok) {
          update((tags) => tags.map((each) => (each === current ? { index: current.index, display_name } : each)));
        }
      }
    }
    for (const removed of before.filter(({ index }) => imageTagFromIndex(index) === undefined)) {
      if (count(await run(client.withAuth("image.tag.Delete", { i_16: removed.index }))).ok) update((tags) => tags.filter((each) => each !== removed));
    }
    if (failures > 0) error(STR_HALF_SYNCED);
    else success(changes > 0 ? STR_SYNCED : STR_NOTHING_TO_SYNC);
  });
}

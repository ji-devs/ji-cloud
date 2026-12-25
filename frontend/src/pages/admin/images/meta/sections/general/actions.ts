// The ticks of the general section (admin/src/images/meta/sections/general/actions.rs): each sends the whole list it is
// in. Consumer: general.tsx.
import type { AffiliationId, AgeRangeId, ImageStyleId } from "../../../../../../contract/index";
import { save } from "../../actions";
import { toggleIn, type EditableImage, type MetaState } from "../../state";

export function toggleStyle(state: MetaState, image: EditableImage, id: ImageStyleId, isOn: boolean): void {
  save(state, { styles: toggleIn(image.styles, id, isOn) });
}

export function toggleAgeRange(state: MetaState, image: EditableImage, id: AgeRangeId, isOn: boolean): void {
  save(state, { age_ranges: toggleIn(image.ageRanges, id, isOn) });
}

export function toggleAffiliation(state: MetaState, image: EditableImage, id: AffiliationId, isOn: boolean): void {
  save(state, { affiliations: toggleIn(image.affiliations, id, isOn) });
}

export function toggleTag(state: MetaState, image: EditableImage, tag: number, isOn: boolean): void {
  save(state, { tags: toggleIn(image.tags, tag, isOn) });
}

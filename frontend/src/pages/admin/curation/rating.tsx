// The stars of an asset (frontend/apps/crates/entry/admin/src/jig_curation/{table,details}/dom.rs).
// Consumers: pages/admin/*-curation. Cases: curation.test.tsx.
import type { JSX } from "@solidjs/web";
import type { JigRating } from "../../../contract/index";
import { unwrapJi } from "../../../lib/crash";
import type { EditableAsset } from "../../../lib/editable-asset";
import { StarRating } from "../../../ui/star-rating/star-rating";

/** JigRating and its three twins, from 1. */
const RATINGS: readonly JigRating[] = ["one", "two", "three"];

export interface RatingProps {
  asset: EditableAsset;
  /** After the change. */
  onRate?: (() => void) | undefined;
}

export function Rating(props: RatingProps): JSX.Element {
  const rating = (): number => {
    const value = props.asset.rating.signal();
    return value === null ? 0 : RATINGS.indexOf(value) + 1;
  };
  const rate = (number: number): void => {
    props.asset.rating.set(unwrapJi(RATINGS[number - 1]));
    props.onRate?.();
  };
  return <StarRating rating={rating()} onNumber={({ number }) => rate(number)} />;
}

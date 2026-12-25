// Three stars, filled up to the rating; a click on one asks for that rating (elements/src/core/rating.ts).
// Consumers: the admin curation tables and details. Cases: star-rating.test.tsx.
//
// Legacy behavior: a rating cannot be taken away; a click on the star that is the rating asks for it again
// (frontend/elements/src/core/rating.ts:26-39, PB-Q-admin-curation-29).
import type { JSX } from "@solidjs/web";
import { FaIcon } from "../fa-icon/fa-icon";
import { hostAttrs, type HostProps } from "../host";
import styles from "./star-rating.module.css";

export interface StarRatingProps {
  /** 0 or nothing: no star is filled. */
  rating?: number | undefined;
  onNumber?: ((detail: { number: number }) => void) | undefined;
  host?: HostProps | undefined;
}

export function StarRating(props: StarRatingProps): JSX.Element {
  const root = hostAttrs("StarRating", styles["host"], () => props.host);
  const isFilled = (star: number): boolean => (props.rating ?? 0) >= star;
  const star = (number: number): JSX.Element => (
    <FaIcon
      icon={isFilled(number) ? "fa-solid fa-star" : "fa-regular fa-star"}
      host={{ class: [styles["star"], isFilled(number) ? styles["starFilled"] : undefined], onClick: () => props.onNumber?.({ number }) }}
    />
  );
  return (
    <span {...root}>
      {star(1)}
      {star(2)}
      {star(3)}
    </span>
  );
}

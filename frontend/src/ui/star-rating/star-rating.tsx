// Three stars, filled up to the rating; a click on one asks for that rating, and on the star that is the rating for none
// (elements/src/core/rating.ts). Consumers: the admin curation tables and details. Cases: star-rating.test.tsx.
import type { JSX } from "@solidjs/web";
import { FaIcon } from "../fa-icon/fa-icon";
import { hostAttrs, type HostProps } from "../host";
import styles from "./star-rating.module.css";

export interface StarRatingProps {
  /** 0 or nothing: no star is filled. */
  rating?: number | undefined;
  /** 0: the rating is to be taken away. */
  onNumber?: ((detail: { number: number }) => void) | undefined;
  host?: HostProps | undefined;
}

export function StarRating(props: StarRatingProps): JSX.Element {
  const root = hostAttrs("StarRating", styles["host"], () => props.host);
  const isFilled = (star: number): boolean => (props.rating ?? 0) >= star;
  const star = (number: number): JSX.Element => (
    <FaIcon
      icon={isFilled(number) ? "fa-solid fa-star" : "fa-regular fa-star"}
      host={{ class: [styles["star"], isFilled(number) ? styles["starFilled"] : undefined], onClick: () => props.onNumber?.({ number: number === props.rating ? 0 : number }) }}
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

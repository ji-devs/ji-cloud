// The badge on a sticker with a link, for the author: where it goes, or that the activity is gone.
//
// Consumers: ../sprite/sprite.tsx, ../text/text.tsx. Cases: links.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { StickerLink } from "../../../../contract/index";
import { FaIcon } from "../../../../ui/fa-icon/fa-icon";
import { transformBoxStyle, type TransformState } from "../../transform/state";
import styles from "./link-badge.module.css";
import { activityName, STR_FINISH } from "./names";
import { linkTarget, type LinkTarget, type StickerLinks } from "./state";

const STR_BROKEN = "Activity was deleted";

function targetName(target: LinkTarget): string {
  if (target.kind === "Module") return activityName(target.module, target.index);
  return target.kind === "Finish" ? STR_FINISH : STR_BROKEN;
}

export interface LinkBadgeProps {
  /** Read once. */
  links: StickerLinks;
  link: StickerLink | undefined;
  /** Of the sticker. Read once. */
  transform: TransformState;
}

export function LinkBadge(props: LinkBadgeProps): JSX.Element {
  const target = (): LinkTarget | undefined => (props.link === undefined ? undefined : linkTarget(props.links, props.link));
  return (
    <Show when={target()}>
      {(shown) => (
        <span class={styles["place"]} style={transformBoxStyle(props.transform)}>
          <span class={[styles["badge"], { [styles["broken"] ?? ""]: shown().kind === "Broken" }]} data-testid="board.linkBadge" data-kind={shown().kind}>
            <FaIcon icon={shown().kind === "Broken" ? "fa-solid fa-link-slash" : "fa-solid fa-link"} />
            {targetName(shown())}
          </span>
        </span>
      )}
    </Show>
  );
}

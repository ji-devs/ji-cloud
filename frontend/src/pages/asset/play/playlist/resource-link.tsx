// The link to one additional resource of a playlist or a course, with the name of its type
// (frontend/apps/crates/entry/asset/play/src/playlist/dom.rs:76-88).
//
// Consumers: playlist-player, ../course/course-landing. Cases: playlist-player.test.tsx, ../course/course-player.test.tsx.
import type { JSX } from "@solidjs/web";
import type { AdditionalResource } from "../../../../contract/index";
import { getLink } from "../../../../lib/asset";
import { FaIcon } from "../../../../ui/fa-icon/fa-icon";

export interface ResourceLinkProps {
  resource: AdditionalResource;
  /** Empty until the types have loaded. */
  typeName: string;
}

export function ResourceLink(props: ResourceLinkProps): JSX.Element {
  return (
    <a data-slot="additional-resources" target="_BLANK" title={props.resource.displayName} href={getLink(props.resource)}>
      <FaIcon icon="fa-light fa-file" /> {props.typeName}
    </a>
  );
}

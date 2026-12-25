// The picture of an activity (frontend/apps/crates/components/src/kidzone/student_jig.rs:42-48).
// Consumers: first-screen, pages/kids. Cases: kidzone.test.tsx.
import type { JSX } from "@solidjs/web";
import type { ModuleKind } from "../../contract/index";
import { MODULE_KIND_STR } from "../../lib/module-kind";
import type { HostProps } from "../host";
import { ImgUi } from "../img-ui/img-ui";

export interface ActivityPictureProps {
  kind: ModuleKind;
  host?: HostProps | undefined;
}

export function ActivityPicture(props: ActivityPictureProps): JSX.Element {
  return <ImgUi path={`entry/jig/modules/large/${MODULE_KIND_STR[props.kind]}.svg`} host={{ ...props.host, "aria-hidden": "true" }} />;
}

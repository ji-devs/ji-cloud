// The Video module's body functions as the editor shell and the player take them.
//
// Owns: the names the kind uses for its body types, and its BodyExt, built from lib/module-body/video
// (shared/rust/src/domain/module/body/video.rs).
// Consumers: module/kinds/video/edit, module/kinds/video/play.
// Cases: lib/module-body/module-body.test.ts checks the functions.
import type { VideoMode, VideoModuleData, VideoStep } from "../../../contract/index";
import type { BodyExt } from "../../../lib/module-body/body";
import { videoBodyExt } from "../../../lib/module-body/video";

export type RawData = VideoModuleData;
export type Mode = VideoMode;
export type Step = VideoStep;

/** BodyExt, BodyConvert and TryFrom<Body> of video::ModuleData. */
export const videoBody: BodyExt<RawData, Mode, Step> = videoBodyExt;

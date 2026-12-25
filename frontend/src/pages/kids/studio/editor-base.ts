// The functions every editor has, whatever it makes (frontend/apps/crates/entry/kids/src/kidzone/studio/editor.rs:23-34).
//
// Consumers: the state file of each editor. Cases: the tests of each editor.
import type { Body, ModuleKind } from "../../../contract/index";

export interface EditorBase {
  /** Everything that's needed is there. A tracked read. */
  isReady(): boolean;
  /** What to say when it isn't. Young students can't type. */
  need(young: boolean): string;
  /** The activity to save, as a value of its own. Whatever this studio doesn't show stays as it was in `saved`. */
  write(kind: ModuleKind, saved: Body | null): Body | undefined;
}

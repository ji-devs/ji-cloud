// The lines of the settings step, by the string the line's component knows them as.
//
// Owns: LineKind (components/src/module/_common/edit/settings/line/state.rs, as_str_id).
// Consumers: settings/state.ts, settings/module-settings-line.tsx, the settings of the groups and kinds.
export type LineKind =
  | "card-view"
  | "game-display"
  | "hint"
  | "next"
  | "rounds"
  | "time-limit"
  | "attempts"
  | "score"
  | "video-play"
  | "video-features"
  | "ordering";

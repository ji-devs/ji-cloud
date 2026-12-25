// Compile-time tests of the generated wire types. Each `@ts-expect-error` line must fail to
// compile; if a generator change makes it compile, tsc reports the unused directive.

import type {
  Body,
  JigCodeUpdateRequest,
  JigPlaySessionDragDrop,
  JigPlayerSettings,
  JigResponse,
  MemoryPlayerSettings,
  LegacyDesignSticker,
  ModuleKind,
  NewSessionResponse,
  PatchProfileRequest,
  SaySomething,
  Slide,
  UpdateSchoolAccountRequest,
  UserOrMe,
  UserProfile,
} from "../generated/types";
import { bodyMemory, jigResponse, triStateUpdateNull, userProfile } from "../generated/fixtures";

// ModuleKind is the variant name, never its i16 discriminant.
export const kind: ModuleKind = "TappingBoard";
// @ts-expect-error a repr enum is not a number on the wire
export const kindNumber: ModuleKind = 5;

// 64-bit integers are plain JSON numbers.
export const count: UserProfile["total_jig_count"] = 4294967303;
// @ts-expect-error not a bigint
export const countBig: UserProfile["total_jig_count"] = 4294967303n;
// @ts-expect-error not a string
export const countString: UserProfile["total_jig_count"] = "4294967303";
export const likes: JigResponse["likes"] = jigResponse.likes;

// Body is externally tagged with camelCase keys.
export const body: Body = bodyMemory;
export const legacyBody: Body = { legacy: { game_id: "g", slide_id: "0" } };
// @ts-expect-error the tag is memoryGame, not memory
export const wrongTag: Body = { memory: { content: null } };

// Required fields are required.
// @ts-expect-error csrf is missing
export const noCsrf: NewSessionResponse = {};

// Each type keeps its own casing: JigPlayerSettings is camelCase ...
export const settings: JigPlayerSettings = { direction: "rtl", scoring: true, dragAssist: false };
// @ts-expect-error drag_assist is spelled dragAssist on the wire
export const snakeSettings: JigPlayerSettings = { direction: "rtl", scoring: true, drag_assist: false };
// ... and module bodies are snake_case.
export const memorySettings: MemoryPlayerSettings = { time_limit: 3, pairs_to_display: null };
// @ts-expect-error time_limit is snake_case on the wire
export const camelMemory: MemoryPlayerSettings = { timeLimit: 3, pairs_to_display: null };

// Tri-state updates: absent keeps, null unsets, a value sets; undefined is not a wire value.
export const keep: UpdateSchoolAccountRequest = {};
export const unset: UpdateSchoolAccountRequest = triStateUpdateNull;
export const set: PatchProfileRequest = { organization: "Hillel" };
export const clear: PatchProfileRequest = { organization: null };
// @ts-expect-error JSON has no undefined
export const undefinedOrg: PatchProfileRequest = { organization: undefined };
// @ts-expect-error email is non-nullable: absent keeps, null is rejected by the backend
export const nullEmail: UpdateSchoolAccountRequest = { email: null };

// Optional-and-skipped fields are absent or a value, never null.
export const noUpdatedAt: UserProfile = { ...userProfile };
// @ts-expect-error updated_at is skipped when None, so null never appears
export const nullUpdatedAt: UserProfile = { ...userProfile, updated_at: null };

export const me: UserOrMe = "me";

// HashMap<usize, _> keys are decimal strings in JSON; the numeric index signature accepts exactly those.
export const dragItems: JigPlaySessionDragDrop["items"] = { "4294967303": { failed_tries: 2 } };
// @ts-expect-error a non-numeric key
export const badKey: JigPlaySessionDragDrop["items"] = { first: { failed_tries: 2 } };

// Types under #[skip_serializing_none] leave None out: those keys are optional, never null.
export const quietSay: SaySomething = { advance_trigger: "tap" };
// @ts-expect-error a None field is left out, so null never appears
export const nullSay: SaySomething = { advance_trigger: "tap", audio_filename: null };
export const bareSlide: Slide = { image_full: "full.jpg", design: { bgs: [], stickers: [] } };
export const bareSticker: LegacyDesignSticker = {
  filename: "s.png",
  transform_matrix: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  hide: false,
  kind: "image",
};

// Option<Option<String>> read without deserialize_optional_field: absent and null both mean None.
export const unnamed: JigCodeUpdateRequest = { name: null, settings: null };

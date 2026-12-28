// Generated, do not edit. Regenerate with `task contract:generate`.
// Source of truth: shared/rust (see documentation/docs/frontend/contract.md).
import type { LimitName } from "./types";

export const LIMIT_DEFAULTS = {
  "appActivities": 50,
  "appResources": 30,
  "pictureMb": 30,
  "soundMb": 30,
  "pdfMb": 10,
  "animationMb": 40,
  "uploadBoxMb": 5,
  "packageFiles": 500,
  "packageFileMb": 10,
  "packageMb": 50,
  "packageTextMb": 3,
  "jigsWithoutPro": 3,
  "resourcesOnBasic": 3,
  "playsPerDayOnFree": 5,
  "playsWithoutAccount": 2,
  "creatorSourcesPerJig": 5,
  "creatorSourceMb": 5,
  "creatorPdfsMb": 10,
  "classStudents": 200,
  "studentRecordingSeconds": 60,
  "studentIdleMinutes": 60
} as const satisfies Partial<Record<LimitName, number>>;

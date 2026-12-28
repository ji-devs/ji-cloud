// Calls to the KidZone API (frontend/apps/crates/entry/kids/src/kidzone/api.rs).
//
// Owns: every request of a student and of the family page, and what a refusal means. The student's session is a cookie the
// browser keeps, so requests go out with credentials. None of these may use the plain helpers of the client: those send
// a 401 to the teachers' sign-in page.
// Consumers: pages/kids. Cases: api.test.ts.
import {
  endpoints,
  type Audio,
  type Client,
  type EntryCodeResponse,
  type EndpointKey,
  type FamilyJig,
  type FamilyToken,
  type GivenJigId,
  type Image,
  type JigId,
  type PathParams,
  type PlayerSessionInstanceResponse,
  type Req,
  type Res,
  type Result,
  type StudentGivenJig,
  type StudentId,
  type StudentJig,
  type StudentJigListResponse,
  type StudentJigPlay,
  type StudentJigSaveRequest,
  type StudentMe,
  type StudentPicturesResponse,
} from "../../../contract/index";
import { api } from "../../../lib/api";
import { rethrowIfCrash } from "../../../lib/crash";
import { apiUrl, REMOTE_TARGET } from "../../../lib/env";

export type Refusal =
  /** Wrong code, password or card, or signed out */
  | "Wrong"
  /** One of the student's own JIGs that was deleted meanwhile */
  | "Gone"
  /** Too many wrong passwords for this student */
  | "StudentWait"
  /** Too many wrong tries from this network */
  | "NetworkWait"
  /** The teacher's plan has no room for another JIG */
  | "AskTeacher"
  /** The class doesn't have this activity */
  | "ModuleOff"
  /** Not a picture, or far too large */
  | "NotUsable"
  /** Anything else, including being offline */
  | "Failed";

const REFUSALS: ReadonlyMap<number, Refusal> = new Map<number, Refusal>([
  [401, "Wrong"],
  [404, "Wrong"],
  [402, "AskTeacher"],
  [403, "ModuleOff"],
  [423, "StudentWait"],
  [429, "NetworkWait"],
]);

const refused = (error: Refusal): { ok: false; error: Refusal } => ({ ok: false, error });

/** Every failure is a refusal, by its status. */
async function call<K extends EndpointKey>(key: K, path: PathParams<K>, req?: Req<K>): Promise<Result<Res<K>, Refusal>> {
  const { result, status } = await api.noAuthWithCredentialsStatus(key, path, req);
  return result.ok ? result : refused(REFUSALS.get(status) ?? "Failed");
}

/** For a JIG of the student's own. */
async function callMine<K extends "student.SaveJig" | "student.SubmitJig" | "student.PlayJig">(key: K, path: PathParams<K>, req?: Req<K>, client: Client = api): Promise<Result<Res<K>, Refusal>> {
  const { result, status } = await client.noAuthWithCredentialsStatus(key, path, req);
  if (result.ok) return result;
  return refused(status === 404 ? "Gone" : (REFUSALS.get(status) ?? "Failed"));
}

function mapped<T, U>(result: Result<T, Refusal>, take: (value: T) => U): Result<U, Refusal> {
  return result.ok ? { ok: true, value: take(result.value) } : result;
}

export function enterCode(code: number): Promise<Result<EntryCodeResponse, Refusal>> {
  return call("student.EntryCode", {}, { code });
}

export function signIn(code: number, student: StudentId, password: string): Promise<Result<StudentMe, Refusal>> {
  return call("student.SignIn", {}, { code, student, password });
}

export function signInWithCard(token: string): Promise<Result<StudentMe, Refusal>> {
  return call("student.CardSignIn", {}, { token });
}

/** Who is signed in; null when nobody is. */
export async function getMe(): Promise<Result<StudentMe | null, Refusal>> {
  return mapped(await call("student.Me", {}), ({ student }) => student);
}

export function signOut(): Promise<Result<null, Refusal>> {
  return call("student.SignOut", {});
}

/** The JIGs from the teacher. */
export async function givenJigs(): Promise<Result<StudentGivenJig[], Refusal>> {
  return mapped(await call("student.ListGiven", {}), ({ jigs }) => jigs);
}

export function playGiven(id: GivenJigId): Promise<Result<PlayerSessionInstanceResponse, Refusal>> {
  return call("student.PlayGiven", { given_jig_id: id });
}

/** The JIGs the student made, and what they can still make. */
export function myJigs(): Promise<Result<StudentJigListResponse, Refusal>> {
  return call("student.ListJigs", {});
}

export function getJig(id: JigId): Promise<Result<StudentJig, Refusal>> {
  return call("student.GetJig", { jig_id: id });
}

export async function createJig(req: StudentJigSaveRequest): Promise<Result<JigId, Refusal>> {
  return mapped(await call("student.CreateJig", {}, req), ({ id }) => id);
}

export function saveJig(id: JigId, req: StudentJigSaveRequest): Promise<Result<null, Refusal>> {
  return callMine("student.SaveJig", { jig_id: id }, req);
}

export function deleteJig(id: JigId): Promise<Result<null, Refusal>> {
  return call("student.DeleteJig", { jig_id: id });
}

export function submitJig(id: JigId): Promise<Result<null, Refusal>> {
  return callMine("student.SubmitJig", { jig_id: id });
}

/** `client` is that of the task that asks, when it can be cancelled. */
export function playJig(id: JigId, client?: Client): Promise<Result<StudentJigPlay, Refusal>> {
  return callMine("student.PlayJig", { jig_id: id }, undefined, client);
}

/** One page of Jigzi's pictures, from 0. */
export function libraryPictures(q: string, page: number): Promise<Result<StudentPicturesResponse, Refusal>> {
  return call("student.LibraryPictures", {}, { q, page });
}

/** What a family link opens. "Wrong" when it's closed. */
export function openFamilyLink(token: FamilyToken): Promise<Result<FamilyJig, Refusal>> {
  return call("student.OpenFamilyLink", {}, { token });
}

export function uploadPicture(picture: Blob): Promise<Result<Image, Refusal>> {
  return upload("student.UploadPicture", picture, isImage);
}

export function uploadRecording(recording: Blob): Promise<Result<Audio, Refusal>> {
  return upload("student.UploadRecording", recording, isAudio);
}

const isAudio = (value: unknown): value is Audio => typeof value === "object" && value !== null && "id" in value && typeof value.id === "string" && "lib" in value && typeof value.lib === "string";
const isImage = (value: unknown): value is Image => isAudio(value);

/**
 * Sends a file as it is (api.rs:137-174). No helper of the client does it this way: the one that uploads adds the
 * teacher's X-CSRF header, takes any 2xx answer and has no reasons for a refusal.
 */
async function upload<T>(key: "student.UploadPicture" | "student.UploadRecording", file: Blob, isAnswer: (value: unknown) => value is T): Promise<Result<T, Refusal>> {
  const { method, path } = endpoints[key];
  try {
    const response = await window.fetch(`${apiUrl(REMOTE_TARGET)}${path}`, { method, credentials: "include", body: file });
    if (response.status === 401) return refused("Wrong");
    if ([400, 413, 422].includes(response.status)) return refused("NotUsable");
    if (response.status !== 201) return refused("Failed");
    const answer: unknown = JSON.parse(await response.text());
    return isAnswer(answer) ? { ok: true, value: answer } : refused("Failed");
  } catch (error) {
    rethrowIfCrash(error);
    return refused("Failed");
  }
}

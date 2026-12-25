// Calls to the ClassMate API, with its refusals turned into something the screens can show
// (frontend/apps/crates/entry/classroom/src/kidzones/api.rs).
//
// Consumers: the actions of pages/classroom/kidzones. Cases: actions.test.ts.
import type {
  AudioId,
  Class,
  ClassCreateRequest,
  ClassCreation,
  ClassId,
  ClassSummary,
  ClassUpdateRequest,
  Client,
  FeedbackId,
  FeedbackRequest,
  GivenJig,
  GivenJigId,
  JigId,
  JigResponse,
  Result,
  StudentId,
  StudentJigPlay,
} from "../../../contract/index";

/**
 * Why ClassMate said no: nobody is signed in any more; it needs the Pro plan; no early access yet, or ClassMate is off on this server; deleted, or not
 * this teacher's; the class is archived; the student changed the JIG since the teacher played it; a JIG that is
 * gone, or that the class has already; anything else,
 * including being offline.
 */
export type Refusal = "SignedOut" | "Pro" | "NotAvailable" | "NotFound" | "Archived" | "Changed" | "JigNotFound" | "JigGiven" | "Failed";

export type Answer<T> = Result<T, Refusal>;

const STR_REFUSALS: Readonly<Record<Refusal, string>> = {
  SignedOut: "You’re not logged in any more. Log in again in another tab, then try again here.",
  Pro: "KidZones are part of the Pro plan. Upgrade to add classes and students.",
  NotAvailable: "ClassMate is coming soon!",
  NotFound: "We couldn’t find that KidZone. It may have been deleted.",
  Archived: "This KidZone is archived, so it can’t be changed.",
  Changed: "That changed in the meantime. Try again.",
  JigNotFound: "This JIG can’t be given. It may have been deleted.",
  JigGiven: "The class has this JIG already.",
  Failed: "That didn’t work. Check your connection and try again.",
};

export function refusalOf(status: number): Refusal {
  switch (status) {
    case 401:
      return "SignedOut";
    case 402:
      return "Pro";
    case 403:
    case 501:
      return "NotAvailable";
    case 404:
      return "NotFound";
    case 409:
      return "Archived";
    case 412:
      return "Changed";
    default:
      return "Failed";
  }
}

export function refusalMessage(refusal: Refusal): string {
  return STR_REFUSALS[refusal];
}

/** The answer of a request whose status is looked at: no redirect to /user/no-auth. */
async function call<T, E>(request: Promise<{ readonly result: Result<T, E>; readonly status: number }>): Promise<Answer<T>> {
  const { result, status } = await request;
  return result.ok ? result : { ok: false, error: refusalOf(status) };
}

function mapAnswer<T, U>(answer: Answer<T>, map: (value: T) => U): Answer<U> {
  return answer.ok ? { ok: true, value: map(answer.value) } : answer;
}

export async function listClasses(client: Client): Promise<Answer<readonly ClassSummary[]>> {
  return mapAnswer(await call(client.withAuthStatus("class.List", {})), (res) => res.classes);
}

export function getClass(client: Client, id: ClassId): Promise<Answer<Class>> {
  return call(client.withAuthStatus("class.Get", { class_id: id }));
}

export function createClass(client: Client, req: ClassCreateRequest): Promise<Answer<Class>> {
  return call(client.withAuthStatus("class.Create", {}, req));
}

/** What is not in `change` goes out as null: Rust writes a missing Option so. */
export function updateClass(client: Client, id: ClassId, change: Partial<ClassUpdateRequest>): Promise<Answer<null>> {
  return call(client.withAuthStatus("class.Update", { class_id: id }, { name: null, ageRange: null, modules: null, ...change }));
}

export function archiveClass(client: Client, id: ClassId): Promise<Answer<null>> {
  return call(client.withAuthStatus("class.Archive", { class_id: id }));
}

export function deleteClass(client: Client, id: ClassId): Promise<Answer<null>> {
  return call(client.withAuthStatus("class.Delete", { class_id: id }));
}

export function addStudents(client: Client, id: ClassId, names: readonly string[]): Promise<Answer<Class>> {
  return call(client.withAuthStatus("class.AddStudents", { class_id: id }, { names: [...names] }));
}

export function renameStudent(client: Client, id: ClassId, student: StudentId, name: string): Promise<Answer<null>> {
  return call(client.withAuthStatus("class.UpdateStudent", { class_id: id, student_id: student }, { name }));
}

export function deleteStudent(client: Client, id: ClassId, student: StudentId): Promise<Answer<null>> {
  return call(client.withAuthStatus("class.DeleteStudent", { class_id: id, student_id: student }));
}

export function newPassword(client: Client, id: ClassId, student: StudentId): Promise<Answer<unknown>> {
  return call(client.withAuthStatus("class.NewPassword", { class_id: id, student_id: student }));
}

export async function listGiven(client: Client, id: ClassId): Promise<Answer<readonly GivenJig[]>> {
  return mapAnswer(await call(client.withAuthStatus("class.ListGiven", { class_id: id })), (res) => res.jigs);
}

export async function giveJig(client: Client, id: ClassId, jigId: JigId): Promise<Answer<GivenJig>> {
  const { result, status } = await client.withAuthStatus("class.Give", { class_id: id }, { jigId });
  if (result.ok) return result;
  return { ok: false, error: status === 404 ? "JigNotFound" : status === 400 ? "JigGiven" : refusalOf(status) };
}

export function setInstructions(client: Client, id: ClassId, given: GivenJigId, instructions: string, audio: AudioId | null): Promise<Answer<null>> {
  return call(client.withAuthStatus("class.UpdateGiven", { class_id: id, given_jig_id: given }, { instructions, instructionsAudio: audio }));
}

export function takeBackJig(client: Client, id: ClassId, given: GivenJigId): Promise<Answer<null>> {
  return call(client.withAuthStatus("class.TakeBack", { class_id: id, given_jig_id: given }));
}

export function newGivenCode(client: Client, id: ClassId, given: GivenJigId): Promise<Answer<GivenJig>> {
  return call(client.withAuthStatus("class.NewGivenCode", { class_id: id, given_jig_id: given }));
}

export async function listCreations(client: Client, id: ClassId): Promise<Answer<readonly ClassCreation[]>> {
  return mapAnswer(await call(client.withAuthStatus("class.ListCreations", { class_id: id })), (res) => res.creations);
}

export function playCreation(client: Client, id: ClassId, jig: JigId): Promise<Answer<StudentJigPlay>> {
  return call(client.withAuthStatus("class.PlayCreation", { class_id: id, jig_id: jig }));
}

export function approveCreation(client: Client, id: ClassId, jig: JigId, version: number): Promise<Answer<unknown>> {
  return call(client.withAuthStatus("class.ApproveCreation", { class_id: id, jig_id: jig }, { version }));
}

export function stopSharing(client: Client, id: ClassId, jig: JigId): Promise<Answer<unknown>> {
  return call(client.withAuthStatus("class.StopSharing", { class_id: id, jig_id: jig }));
}

export function deleteCreation(client: Client, id: ClassId, jig: JigId): Promise<Answer<unknown>> {
  return call(client.withAuthStatus("class.DeleteCreation", { class_id: id, jig_id: jig }));
}

export function addFeedback(client: Client, id: ClassId, jig: JigId, req: FeedbackRequest): Promise<Answer<unknown>> {
  return call(client.withAuthStatus("class.AddFeedback", { class_id: id, jig_id: jig }, req));
}

export function deleteFeedback(client: Client, id: ClassId, jig: JigId, feedback: FeedbackId): Promise<Answer<unknown>> {
  return call(client.withAuthStatus("class.DeleteFeedback", { class_id: id, jig_id: jig, feedback_id: feedback }));
}

/** Which JIGs the "Give a JIG" window looks through. */
export type Source = "Mine" | "Jigzi";

export interface FoundJigs {
  readonly jigs: readonly JigResponse[];
  /** How many pages there are. */
  readonly pages: number;
}

/** A page of published JIGs. The site's own request helper: 401 and 403 lead to /user/no-auth. */
export async function findJigs(client: Client, source: Source, q: string, page: number): Promise<Answer<FoundJigs>> {
  const answer = await requestJigs(client, source, q, page);
  return answer.ok ? { ok: true, value: { jigs: answer.value.jigs, pages: answer.value.pages } } : { ok: false, error: "Failed" };
}

function requestJigs(client: Client, source: Source, q: string, page: number) {
  if (source === "Mine") {
    // Without words the newest first. Like the search, it lists a JIG once it has been synced after publishing.
    if (q === "") return client.withAuth("jig.Browse", {}, { isPublished: true, authorId: "me", draftOrLive: "live", page });
    return client.withAuth("jig.Search", {}, { q, page, isPublished: true, authorId: "me" });
  }
  return client.withAuth("jig.Search", {}, { ...(q === "" ? {} : { q }), page, isPublished: true, privacyLevel: ["public"], blocked: false });
}

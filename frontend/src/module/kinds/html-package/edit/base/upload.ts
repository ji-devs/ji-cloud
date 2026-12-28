// The upload of a folder or a zip and its check, from the picked files to an approved package. The activity and its source
// go the same way: a target says which requests are made, and where the id is kept.
//
// It outlives the editor's base, which undo and redo make again: there is one per history. The id of the latest upload is
// kept, so the check goes on without the page, and its answer is there when the teacher comes back.
// External contract: each file goes with PUT to an address that the API gives, straight to the storage.
// Consumers: ./state.ts, ./source.ts; the views read `state`. Cases: ../editor.test.tsx.
import type { Answer, Client, EndpointKey, HtmlPackageCreateRequest, HtmlPackageId, HtmlPackageRef, HtmlPackageResponse } from "../../../../../contract/index";
import { createAsyncLoader, type Run } from "../../../../../lib/async-loader";
import { rethrowIfCrash } from "../../../../../lib/crash";
import { limit } from "../../../../../lib/limits";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import { sideEffectStatusCode } from "../../../../../lib/side-effect-status-code";
import { ZIP_FILE, type Folder, type FolderFile, type Zip } from "./folder";

export const STR_NO_FILES = "The folder is empty.";
const STR_TOO_MANY_FILES = (most: number): string => `The folder has more than ${most} files. Choose the folder with the finished activity, not the whole project it was made in.`;
export const STR_SWITCHED_OFF = "Jigzi has switched this activity off.";

const POLL_MS = 3000;
const RETRY_MS = 1000;
/** Files on their way at the same time. */
const AT_ONCE = 6;
const TRIES = 3;
/** The folder breaks a rule, a limit is reached, the check kept breaking off, or the checks are switched off. The body has only a message. */
const STATUSES_FOR_PERSON: ReadonlySet<number> = new Set([400, 409, 429, 501]);

export type UploadState =
  | { readonly kind: "Idle" }
  /** There is an upload, and its state is being asked for. */
  | { readonly kind: "Loading" }
  /** `sent` and `total` in bytes. */
  | { readonly kind: "Uploading"; readonly name: string; readonly sent: number; readonly total: number }
  | { readonly kind: "Checking"; readonly name: string }
  | { readonly kind: "Refused"; readonly name: string; readonly reasons: readonly string[] }
  /** The check stopped without an answer. It can be started again. */
  | { readonly kind: "Unchecked"; readonly id: HtmlPackageId; readonly name: string }
  /** The files didn't arrive. */
  | { readonly kind: "Lost" };

export interface Upload {
  readonly state: Mutable<UploadState>;
  /** What is kept of it. */
  readonly id: Pick<Mutable<HtmlPackageId | null>, "get" | "signal">;
  start(picked: Folder | Zip): void;
  /** Says why nothing can be uploaded. */
  refuse(reason: string): void;
  /** Once more, for a check that stopped. */
  checkAgain(id: HtmlPackageId, name: string): void;
  /** Forgets the upload, whatever its state. */
  forget(): void;
}

interface Answered<K extends EndpointKey> {
  readonly result: Answer<K>;
  readonly status: number;
}

/** What is uploaded: an activity or a source. */
export interface UploadTarget {
  create(client: Client, request: HtmlPackageCreateRequest): Promise<Answered<"html_package.Create" | "html_package.CreateSource">>;
  /** Starts the check; `now` is how it is doing, if the API said yes. */
  check(client: Client, id: HtmlPackageId): Promise<Answered<"html_package.Check" | "html_package.CheckSource"> & { readonly now: HtmlPackageResponse | undefined }>;
  /** How it is doing; undefined when the API gives no answer. */
  get(client: Client, id: HtmlPackageId): Promise<HtmlPackageResponse | undefined>;
  /** Keeps the id for the next visit, in the place of the one before. Null: the person gave it up. */
  remember(id: HtmlPackageId | null, before: HtmlPackageId | null): void;
  /** It passed. */
  onApproved(approved: HtmlPackageRef): void;
  /** The state when nothing is known about the upload of the last visit. */
  unknown(): UploadState;
}

class LostError extends Error {}

/** What the API says to the person, line by line; undefined when it says nothing they can act on. */
function refusal<K extends EndpointKey>({ result, status }: Answered<K>): readonly string[] | undefined {
  if (result.ok || result.error.kind !== "Response" || !STATUSES_FOR_PERSON.has(status)) return undefined;
  const { error } = result.error;
  const message: unknown = typeof error === "object" ? Reflect.get(error, "message") : undefined;
  return typeof message === "string" && message !== "" ? message.split("\n") : undefined;
}

const later = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

async function put(run: Run, signal: AbortSignal, url: string, file: File): Promise<void> {
  for (let attempt = 1; attempt <= TRIES; attempt++) {
    try {
      const response = await run(fetch(url, { method: "PUT", body: file, signal }));
      if (response.ok) return;
    } catch (error) {
      rethrowIfCrash(error);
    }
    if (attempt < TRIES) await run(later(RETRY_MS * attempt));
  }
  throw new LostError();
}

/** `saved`: the upload of the last visit. */
export function createUpload(target: UploadTarget, saved: HtmlPackageId | null): Upload {
  const state = createMutable<UploadState>(saved === null ? { kind: "Idle" } : { kind: "Loading" });
  const upload = createMutable(saved);
  const loader = createAsyncLoader();

  const remember = (id: HtmlPackageId | null): void => {
    target.remember(id, upload.replace(id));
  };

  /** Shows the state of a package and waits while it is being checked. */
  const follow = async (run: Run, client: Client, first: HtmlPackageResponse): Promise<void> => {
    let now = first;
    for (;;) {
      const { id, name, status, reasons } = now;
      switch (status) {
        case "checking":
          state.set({ kind: "Checking", name });
          break;
        case "approved":
          state.set({ kind: "Idle" });
          upload.set(null);
          target.onApproved({ id, name });
          return;
        case "rejected":
          state.set({ kind: "Refused", name, reasons });
          return;
        case "disabled":
          state.set({ kind: "Refused", name, reasons: [STR_SWITCHED_OFF] });
          return;
        case "failed":
          state.set({ kind: "Unchecked", id, name });
          return;
        case "uploading":
          // The page was closed before every file was sent.
          state.set({ kind: "Lost" });
          return;
      }
      await run(later(POLL_MS));
      // The check goes on without a connection.
      now = (await run(target.get(client, id))) ?? now;
    }
  };

  const check = async (run: Run, client: Client, id: HtmlPackageId, name: string): Promise<void> => {
    state.set({ kind: "Checking", name });
    const answer = await run(target.check(client, id));
    await run(sideEffectStatusCode(answer.status));
    if (answer.now !== undefined) {
      await follow(run, client, answer.now);
      return;
    }
    const reasons = refusal(answer);
    state.set(reasons === undefined ? { kind: "Unchecked", id, name } : { kind: "Refused", name, reasons });
  };

  const send = async (run: Run, client: Client, signal: AbortSignal, picked: Folder | Zip): Promise<void> => {
    const { name } = picked;
    const isZip = "zip" in picked;
    const files = isZip ? [{ path: ZIP_FILE, size: picked.zip.size, file: picked.zip }] : picked.files;
    const total = files.reduce((sum, { size }) => sum + size, 0);
    state.set({ kind: "Uploading", name, sent: 0, total });
    const answer = await run(target.create(client, isZip ? { name, files: [], zipSize: picked.zip.size } : { name, files: files.map(({ path, size }) => ({ path, size })) }));
    await run(sideEffectStatusCode(answer.status));
    if (!answer.result.ok) {
      const reasons = refusal(answer);
      state.set(reasons === undefined ? { kind: "Lost" } : { kind: "Refused", name, reasons });
      return;
    }
    const { id, uploads } = answer.result.value;
    remember(id);

    const urls = new Map(uploads.map(({ path, url }) => [path, url]));
    const waiting: FolderFile[] = [...files];
    let sent = 0;
    let isLost = false;
    const worker = async (): Promise<void> => {
      for (let next = waiting.pop(); next !== undefined; next = waiting.pop()) {
        const url = urls.get(next.path);
        if (url === undefined) throw new LostError();
        await put(run, signal, url, next.file);
        // Another file didn't arrive, so the rest are of no use.
        if (isLost) return;
        sent += next.size;
        state.set({ kind: "Uploading", name, sent, total });
      }
    };
    try {
      await run(Promise.all(Array.from({ length: AT_ONCE }, worker)));
    } catch (error) {
      rethrowIfCrash(error);
      if (!(error instanceof LostError)) throw error;
      isLost = true;
      state.set({ kind: "Lost" });
      return;
    }
    await check(run, client, id, name);
  };

  if (saved !== null) {
    loader.load(async (run, client) => {
      const now = await run(target.get(client, saved));
      if (now === undefined) state.set(target.unknown());
      else await follow(run, client, now);
    });
  }

  const refuse = (name: string, reason: string): void => {
    loader.cancel();
    state.set({ kind: "Refused", name, reasons: [reason] });
  };

  return {
    state,
    id: upload,
    start: (picked) => {
      const count = "zip" in picked ? 1 : picked.files.length;
      const most = limit("packageFiles");
      const problem = count === 0 ? STR_NO_FILES : count > most ? STR_TOO_MANY_FILES(most) : undefined;
      if (problem === undefined) {
        loader.load((run, client, signal) => send(run, client, signal, picked));
      } else {
        refuse(picked.name, problem);
      }
    },
    refuse: (reason) => refuse("", reason),
    checkAgain: (id, name) => loader.load((run, client) => check(run, client, id, name)),
    forget: () => {
      loader.cancel();
      state.set({ kind: "Idle" });
      remember(null);
    },
  };
}

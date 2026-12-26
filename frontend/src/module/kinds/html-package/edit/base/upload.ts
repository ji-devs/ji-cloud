// The upload of a folder and its check, from the picked files to an approved package.
//
// It outlives the editor's base, which undo and redo make again: there is one per history. The module keeps the id of the
// latest upload, so the check goes on without the page, and its answer is there when the teacher comes back.
// External contract: each file goes with PUT to an address that the API gives, straight to the storage.
// Consumers: ./state.ts; the views read `state`. Cases: ../editor.test.tsx.
import type { Answer, Client, EndpointKey, HtmlPackageContent, HtmlPackageId, HtmlPackageRef, HtmlPackageResponse } from "../../../../../contract/index";
import { createAsyncLoader, type Run } from "../../../../../lib/async-loader";
import { rethrowIfCrash } from "../../../../../lib/crash";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import { sideEffectStatusCode } from "../../../../../lib/side-effect-status-code";
import type { HistoryState } from "../../../../shell/edit/history/state";
import type { RawData } from "../../body";
import { MAX_FILES, type Folder, type FolderFile } from "./folder";

export const STR_NO_FILES = "The folder is empty.";
export const STR_TOO_MANY_FILES = `The folder has more than ${MAX_FILES} files. Choose the folder with the finished activity, not the whole project it was made in.`;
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
  /** The module has an upload, and its state is being asked for. */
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
  /** What the module keeps of it. */
  readonly id: Pick<Mutable<HtmlPackageId | null>, "get">;
  start(folder: Folder): void;
  /** Says why nothing can be uploaded. */
  refuse(reason: string): void;
  /** Once more, for a check that stopped. */
  checkAgain(id: HtmlPackageId, name: string): void;
  /** Forgets the upload, whatever its state. */
  forget(): void;
}

class LostError extends Error {}

/** What the API says to the person, line by line; undefined when it says nothing they can act on. */
function refusal<K extends EndpointKey>({ result, status }: { readonly result: Answer<K>; readonly status: number }): readonly string[] | undefined {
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

/** `onApproved` gets the package that the module plays from now on. */
export function createUpload(history: HistoryState<RawData>, saved: HtmlPackageContent, onApproved: (approved: HtmlPackageRef) => void): Upload {
  const state = createMutable<UploadState>(saved.upload === null ? { kind: "Idle" } : { kind: "Loading" });
  const upload = createMutable(saved.upload);
  const loader = createAsyncLoader();

  const remember = (id: HtmlPackageId | null): void => {
    upload.set(id);
    history.saveCurrentModify(({ content }) => {
      if (content !== null) content.upload = id;
    });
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
          onApproved({ id, name });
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
      const answer = await run(client.withAuth("html_package.Get", { html_package_id: id }));
      // The check goes on without a connection.
      if (answer.ok) now = answer.value;
    }
  };

  const check = async (run: Run, client: Client, id: HtmlPackageId, name: string): Promise<void> => {
    state.set({ kind: "Checking", name });
    const answer = await run(client.withAuthStatus("html_package.Check", { html_package_id: id }));
    await run(sideEffectStatusCode(answer.status));
    if (answer.result.ok) {
      await follow(run, client, answer.result.value);
      return;
    }
    const reasons = refusal(answer);
    state.set(reasons === undefined ? { kind: "Unchecked", id, name } : { kind: "Refused", name, reasons });
  };

  const send = async (run: Run, client: Client, signal: AbortSignal, { name, files }: Folder): Promise<void> => {
    const total = files.reduce((sum, { size }) => sum + size, 0);
    state.set({ kind: "Uploading", name, sent: 0, total });
    const answer = await run(client.withAuthStatus("html_package.Create", {}, { name, files: files.map(({ path, size }) => ({ path, size })) }));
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

  if (saved.upload !== null) {
    const id = saved.upload;
    loader.load(async (run, client) => {
      const answer = await run(client.withAuth("html_package.Get", { html_package_id: id }));
      if (answer.ok) await follow(run, client, answer.value);
      // A copy of a JIG has the upload of the person who made the original, which is nobody else's business.
      else state.set({ kind: saved.package === null ? "Lost" : "Idle" });
    });
  }

  const refuse = (name: string, reason: string): void => {
    loader.cancel();
    state.set({ kind: "Refused", name, reasons: [reason] });
  };

  return {
    state,
    id: upload,
    start: (folder) => {
      const { name, files } = folder;
      const problem = files.length === 0 ? STR_NO_FILES : files.length > MAX_FILES ? STR_TOO_MANY_FILES : undefined;
      if (problem === undefined) {
        loader.load((run, client, signal) => send(run, client, signal, folder));
      } else {
        refuse(name, problem);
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

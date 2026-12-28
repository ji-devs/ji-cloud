// The source of a Custom Activity: what it was made from. The API keeps it by the JIG and the activity, not in the module's
// body, which every player can read. So it has no undo, and it is asked for each time the editor opens.
//
// Consumers: ./state.ts, ./sidebar/source-section.tsx. Cases: ../source.test.tsx.
import type { Client, HtmlPackageId, HtmlPackageResponse, HtmlPackageSource, HtmlPackageSourceResponse, JigId, ModuleId } from "../../../../../contract/index";
import { createAsyncLoader } from "../../../../../lib/async-loader";
import { downloadUrl } from "../../../../../lib/download-url";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import { error as errorToast, fetchErrorMessage } from "../../../../../ui/toasts/toasts";
import { createUpload, type Upload } from "./upload";

const STR_NOT_DOWNLOADED = "The source couldn’t be downloaded: ";
const STR_NOT_REMOVED = "The source couldn’t be removed: ";

/** What the API has for the activity. */
export interface KeptSource extends HtmlPackageSource {
  /** The activity's package when this was asked for: a later one may not be made from this source. */
  readonly packageThen: HtmlPackageId | null;
}

export interface Source {
  readonly kept: Pick<Mutable<KeptSource | null>, "get" | "signal">;
  readonly upload: Upload;
  /** The activity was changed after its source was added. Tracked. */
  isOlder(kept: KeptSource): boolean;
  download(): void;
  remove(): void;
}

/** `played`: the activity's package, or the one that is to replace it. */
export function createSource(jigId: JigId, moduleId: ModuleId, played: Pick<Mutable<HtmlPackageId | null>, "get" | "signal">, now: HtmlPackageSourceResponse): Source {
  const params = { jig_id: jigId, module_id: moduleId };
  const keep = ({ source }: HtmlPackageSourceResponse): KeptSource | null => source && { ...source, packageThen: played.get() };
  const kept = createMutable(keep(now));
  const loader = createAsyncLoader();

  /** An upload that is gone has become the source, or was given up in another window. Nothing is left to wait for in either case. */
  const read = (id: HtmlPackageId, answer: HtmlPackageSourceResponse): HtmlPackageResponse => {
    kept.set(keep(answer));
    return answer.upload ?? { id, name: "", status: "approved", reasons: [] };
  };
  const removeOnServer = (client: Client, given: HtmlPackageId | null) => client.withAuth("html_package.DeleteSource", params, { upload: given });

  const upload = createUpload(
    {
      create: (client, request) => client.withAuthStatus("html_package.CreateSource", params, request),
      check: async (client, id) => {
        const answer = await client.withAuthStatus("html_package.CheckSource", params);
        return { ...answer, now: answer.result.ok ? read(id, answer.result.value) : undefined };
      },
      get: async (client, id) => {
        const answer = await client.withAuth("html_package.GetSource", params);
        return answer.ok ? read(id, answer.value) : undefined;
      },
      remember: (id, before) => {
        // The API has it already. If it doesn't hear that it was given up, the upload is here again next time.
        if (id === null && before !== null) loader.load(async (run, client) => void (await run(removeOnServer(client, before))));
      },
      onApproved: () => undefined,
      unknown: () => ({ kind: "Lost" }),
    },
    now.upload?.id ?? null,
  );

  return {
    kept,
    upload,
    isOlder: ({ isOlder, packageThen }) => isOlder || played.signal() !== packageThen,
    download: () => {
      const name = kept.get()?.name ?? "";
      loader.load(async (run, client) => {
        const answer = await run(client.withAuth("html_package.DownloadSource", params));
        if (answer.ok) downloadUrl(`${name}-source.zip`, answer.value.url);
        else errorToast(STR_NOT_DOWNLOADED + fetchErrorMessage(answer.error));
      });
    },
    remove: () =>
      loader.load(async (run, client) => {
        const answer = await run(removeOnServer(client, null));
        if (answer.ok) kept.set(null);
        else errorToast(STR_NOT_REMOVED + fetchErrorMessage(answer.error));
      }),
  };
}

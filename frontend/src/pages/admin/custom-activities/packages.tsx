// The uploaded folders, newest first, with what the check said and cost, and a way to stop or check one.
//
// Consumers: custom-activities.tsx. Cases: custom-activities.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { AdminHtmlPackage, AdminHtmlPackageListResponse, Answer, Client, HtmlPackageStatus } from "../../../contract/index";
import { createAsyncLoader } from "../../../lib/async-loader";
import { formatSize } from "../../../lib/format-size";
import { onCapture } from "../../../lib/listen";
import { createMutable } from "../../../lib/mutable";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { DIR_AUTO } from "../../../ui/direction";
import { error as errorToast, fetchErrorMessage } from "../../../ui/toasts/toasts";
import { ask } from "../ask";
import { formatDay } from "../day";
import { dollars } from "../image-generation/models";
import page from "../search-settings/search-settings.module.css";
import { PageControls } from "../tables/page-controls";
import { createTasks } from "../tasks";
import { whole } from "../whole-answer";
import styles from "./custom-activities.module.css";

const STR_HEADING = "Uploaded folders";
const STR_FILTER = "Show";
const STR_ALL = "All";
const STR_STATUS: Readonly<Record<HtmlPackageStatus, string>> = {
  approved: "Passed",
  rejected: "Didn’t pass",
  checking: "Being checked",
  failed: "Check stopped",
  uploading: "Not fully uploaded",
  disabled: "Switched off",
};
const STATUSES: readonly HtmlPackageStatus[] = ["approved", "rejected", "checking", "failed", "uploading", "disabled"];
const STR_NONE = "No folders here yet.";
const STR_LOADING = "Loading…";
const STR_LOAD_FAILED = "Couldn't load the folders: ";
const STR_FAILED = "That didn't work: ";
const STR_DETAILS = "What the check found";
const STR_UNKNOWN = "Deleted user";
const STR_SWITCH_OFF = "Switch off";
const STR_SWITCH_ON = "Switch on";
const STR_CHECK_AGAIN = "Check again";
const STR_ASK_TITLE = "Switch off this activity?";
const STR_ASK = "It stops playing in every JIG that uses it. You can switch it on again.";
const STR_SOURCE = "Source of an activity";
const STR_ASK_TITLE_SOURCE = "Switch off this source?";
const STR_ASK_SOURCE = "It can’t be downloaded or used any more. The activity keeps playing. You can switch it on again.";

const isList = ({ packages, pages }: Partial<AdminHtmlPackageListResponse>): boolean => Array.isArray(packages) && typeof pages === "number";

type Change = (client: Client, id: string) => Promise<Answer<"html_package.AdminUpdate" | "html_package.AdminRecheck">>;
const switchTo = (disabled: boolean): Change => (client, id) => client.withAuth("html_package.AdminUpdate", { html_package_id: id }, { disabled });
const checkAgain: Change = (client, id) => client.withAuth("html_package.AdminRecheck", { html_package_id: id });

export function Packages(): JSX.Element {
  const list = createMutable<AdminHtmlPackageListResponse | null>(null);
  const error = createMutable<string | null>(null);
  const status = createMutable<HtmlPackageStatus | null>(null);
  const activePage = createMutable(0);
  const loader = createAsyncLoader();
  const tasks = createTasks();

  const load = (): void =>
    loader.load(async (run, client) => {
      const wanted = status.get();
      const answer = whole(await run(client.withAuth("html_package.AdminList", {}, { ...(wanted !== null && { status: wanted }), page: activePage.get() })), isList);
      error.set(answer.ok ? null : STR_LOAD_FAILED + fetchErrorMessage(answer.error));
      if (answer.ok) list.set(answer.value);
    });
  load();

  const goTo = (next: number): void => {
    if (next === activePage.get()) return;
    activePage.set(next);
    load();
  };
  const change = (item: AdminHtmlPackage, how: Change): void =>
    tasks.run(async (client) => {
      const answer = await how(client, item.id);
      if (!answer.ok) errorToast(STR_FAILED + fetchErrorMessage(answer.error));
      load();
    });

  return (
    <section class={[page["section"], styles["packages"]]}>
      <h2 class={page["heading"]}>{STR_HEADING}</h2>
      <div class={styles["controls"]}>
        <label class={styles["filter"]}>
          {STR_FILTER}
          <select
            ref={(element) =>
              onCapture("change", () => {
                status.set(STATUSES.find((name) => name === element.value) ?? null);
                activePage.set(0);
                load();
              })(element)
            }
          >
            <option value="">{STR_ALL}</option>
            <For each={STATUSES}>{(name) => <option value={name}>{STR_STATUS[name]}</option>}</For>
          </select>
        </label>
        <Show when={(list.signal()?.pages ?? 0) > 1}>
          <PageControls
            activePage={activePage.signal()}
            pages={{ count: list.signal()?.pages ?? 0 }}
            isNextDisabled={activePage.signal() + 1 >= (list.signal()?.pages ?? 0)}
            onGoToPrevious={() => goTo(activePage.get() - 1)}
            onGoToNext={() => goTo(activePage.get() + 1)}
            onGoToPage={goTo}
          />
        </Show>
      </div>
      <Show when={error.signal()}>
        {(message) => (
          <p class={[page["text"], page["error"]]} role="alert">
            {message()}
          </p>
        )}
      </Show>
      <Show when={list.signal()} fallback={<Show when={error.signal() === null}><p class={page["text"]}>{STR_LOADING}</p></Show>}>
        {(loaded) => (
          <ul class={styles["list"]}>
            <For each={loaded().packages} fallback={<li class={page["text"]}>{STR_NONE}</li>}>
              {(item) => <PackageRow item={item} isBusy={tasks.isRunning()} onChange={(how) => change(item, how)} />}
            </For>
          </ul>
        )}
      </Show>
    </section>
  );
}

interface PackageRowProps {
  readonly item: AdminHtmlPackage;
  readonly isBusy: boolean;
  onChange(how: Change): void;
}

function PackageRow(props: PackageRowProps): JSX.Element {
  const facts = (): string =>
    [...(props.item.isSource ? [STR_SOURCE] : []), props.item.fileCount === 1 ? "1 file" : `${props.item.fileCount} files`, formatSize(props.item.totalBytes), `checks ${dollars(props.item.costMicroUsd)}`, formatDay(props.item.createdAt)].join(" · ");
  const found = (): readonly string[] => [...props.item.reasons, props.item.summary, ...props.item.findings].filter((line) => line !== "");
  const askFirst = (): void =>
    ask({ title: props.item.isSource ? STR_ASK_TITLE_SOURCE : STR_ASK_TITLE, message: props.item.isSource ? STR_ASK_SOURCE : STR_ASK, confirmText: STR_SWITCH_OFF }, (isConfirmed) => {
      if (isConfirmed) props.onChange(switchTo(true));
    });
  return (
    <li class={styles["package"]} data-testid="customActivities.package">
      <div class={styles["head"]}>
        <strong dir={DIR_AUTO}>{props.item.name}</strong>
        <span class={styles["status"]} data-status={props.item.status}>
          {STR_STATUS[props.item.status]}
        </span>
      </div>
      <p class={[page["text"], page["hint"]]}>
        <bdi>{props.item.authorName ?? STR_UNKNOWN}</bdi>
        {` · ${facts()}`}
      </p>
      <Show when={found().length > 0}>
        <details class={styles["details"]}>
          <summary>{STR_DETAILS}</summary>
          <ul class={styles["found"]}>
            <For each={found()}>{(line) => <li dir={DIR_AUTO}>{line}</li>}</For>
          </ul>
        </details>
      </Show>
      <Show when={props.item.status === "approved"}>
        <ButtonRect color="red" kind="text" disabled={props.isBusy} host={{ ref: onCapture("click", askFirst) }}>
          {STR_SWITCH_OFF}
        </ButtonRect>
      </Show>
      <Show when={props.item.status === "disabled"}>
        <ButtonRect color="blue" kind="text" disabled={props.isBusy} host={{ ref: onCapture("click", () => props.onChange(switchTo(false))) }}>
          {STR_SWITCH_ON}
        </ButtonRect>
      </Show>
      <Show when={props.item.status === "rejected" || props.item.status === "failed"}>
        <ButtonRect color="blue" kind="text" disabled={props.isBusy} host={{ ref: onCapture("click", () => props.onChange(checkAgain)) }}>
          {STR_CHECK_AGAIN}
        </ButtonRect>
      </Show>
    </li>
  );
}

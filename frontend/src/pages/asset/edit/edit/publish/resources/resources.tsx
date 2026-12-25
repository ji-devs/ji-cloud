// The additional resources on the publish form: each with its link and type, and the button that adds one
// (frontend/apps/crates/entry/asset/edit/src/edit/publish/pre_publish/dom/mod.rs:386-410, additional_resource/dom.rs,
// add_additional_resource/dom.rs). Consumer: ../pre-publish.tsx. Cases: resources.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Match, Show, Switch } from "solid-js";
import type { AdditionalResource } from "../../../../../../contract/index";
import { getLink } from "../../../../../../lib/asset";
import { index } from "../../../../../../lib/crash";
import { isDebugLog, REMOTE_TARGET } from "../../../../../../lib/env";
import { onCapture } from "../../../../../../lib/listen";
import { emitted, routedMemo } from "../../../../../../lib/routed";
import { FaButton } from "../../../../../../ui/fa-button/fa-button";
import { FaIcon } from "../../../../../../ui/fa-icon/fa-icon";
import { OverlayContent } from "../../../../../../ui/overlay-content/overlay-content";
import { OverlayHandle } from "../../../../../../ui/overlay/overlay-handle";
import { ProgressBar } from "../../../../../../ui/progress-bar/progress-bar";
import type { PublishForm } from "../state";
import { AddFile } from "./add-file";
import { AddLink } from "./add-link";
import { EditPublishResource } from "./edit-publish-resource";
import { EditPublishResourceAdd } from "./edit-publish-resource-add";
import { EditPublishResourceButtonAdd } from "./edit-publish-resource-button-add";
import { createAddResource, deleteResource, type AddPopup, type AddResourceState } from "./state";

const STR_UPLOAD_FILE = "Upload file";
const STR_ADD_LINK = "Add link";

interface FormProps {
  /** Read once. */
  readonly form: PublishForm;
}

export function Resources(props: FormProps): JSX.Element {
  const { form } = props;
  const { additionalResources } = form.asset;
  if (form.asset.kind !== "resource") {
    return (
      <>
        <For each={additionalResources.signal()}>{(resource) => <ResourceRow form={form} resource={resource} />}</For>
        <AddResource form={form} />
      </>
    );
  }
  // Legacy behavior: a resource shows its first additional resource only, and then no button to add one
  // (frontend/apps/crates/entry/asset/edit/src/edit/publish/pre_publish/dom/mod.rs:397-409, PB-Q-asset-edit-34). It is
  // built for each count, so a list of the same length that replaces this one does not show.
  const count = routedMemo(() => additionalResources.signal().length);
  return (
    <Show when={emitted(count)} keyed fallback={<Show when={emitted(count) === 0}><AddResource form={form} /></Show>}>
      {(_count) => <ResourceRow form={form} resource={index(additionalResources.get(), 0)} />}
    </Show>
  );
}

function ResourceRow(props: FormProps & { readonly resource: AdditionalResource }): JSX.Element {
  const { form, resource } = props;
  const loader = form.editor.deps.createLoader();
  const link = getLink(resource);
  // log::info!: only the local and sandbox builds have a logger.
  if (isDebugLog(REMOTE_TARGET)) console.info(JSON.stringify(link));
  return (
    <EditPublishResource
      label={resource.displayName}
      resourceHref={link}
      resourceType={form.resourceTypes.find(({ id }) => id === resource.resourceTypeId)?.display_name ?? ""}
      delete={<FaButton icon="fa-light fa-trash-can" testId="publish.resourceDelete" host={{ "data-slot": "delete", ref: onCapture("click", () => deleteResource(form, loader, resource)) }} />}
    />
  );
}

function AddResource(props: FormProps): JSX.Element {
  const state = createAddResource(props.form);
  const { activePopup, loader } = state;
  return (
    <span data-slot="resources" style={{ display: "contents" }}>
      <Show
        when={loader.isLoading()}
        fallback={<EditPublishResourceButtonAdd host={{ ref: onCapture("click", () => { activePopup.update((popup) => (popup === null ? "main" : null)); }) }} />}
      >
        <ProgressBar progress="infinite" />
      </Show>
      <Show when={activePopup.signal()} keyed>
        {(popup) => <Popup state={state} popup={popup} />}
      </Show>
    </span>
  );
}

/** The box that the popup is placed by: an empty item of the list, which has the list's gap. */
function Popup(props: { /** Both read once. */ readonly state: AddResourceState; readonly popup: AddPopup }): JSX.Element {
  const { state, popup } = props;
  let anchor: HTMLElement | undefined;
  return (
    <div ref={(element) => { anchor = element; }}>
      <OverlayHandle>
        <OverlayContent target={() => anchor} contentAnchor="oppositeV" targetAnchor="bm">
          <Switch>
            <Match when={popup === "main"}>
              <MainPopup state={state} />
            </Match>
            <Match when={popup === "file"}>
              <AddFile state={state} />
            </Match>
            <Match when={popup === "link"}>
              <AddLink state={state} />
            </Match>
          </Switch>
        </OverlayContent>
      </OverlayHandle>
    </div>
  );
}

function MainPopup(props: { /** Read once. */ readonly state: AddResourceState }): JSX.Element {
  const { activePopup } = props.state;
  return (
    <EditPublishResourceAdd
      close={<FaButton icon="fa-light fa-xmark" host={{ "data-slot": "close", ref: onCapture("click", () => activePopup.set(null)) }} />}
      options={
        <>
          <button data-slot="options" data-testid="publish.addFile" ref={onCapture("click", () => activePopup.set("file"))}>
            <FaIcon icon="fa-light fa-arrow-up-from-bracket" />
            <span>{STR_UPLOAD_FILE}</span>
          </button>
          <button data-slot="options" data-testid="publish.addLink" ref={onCapture("click", () => activePopup.set("link"))}>
            <FaIcon icon="fa-light fa-link-simple" />
            <span>{STR_ADD_LINK}</span>
          </button>
        </>
      }
    />
  );
}

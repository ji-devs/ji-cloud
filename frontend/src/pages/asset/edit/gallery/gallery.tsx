// The "My JIGs" page and its siblings for resources, playlists and courses: create, search, page through, duplicate and
// delete the user's assets (frontend/apps/crates/entry/asset/edit/src/gallery/dom.rs).
// Consumers: pages/asset/edit/router.tsx. Cases: ../router.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { Asset, AssetId, AssetType, Route } from "../../../../contract/index";
import { event as analyticsEvent } from "../../../../lib/analytics";
import { defaultPlayerOptionsFromId, getLink } from "../../../../lib/asset";
import { assetIdUuid } from "../../../../lib/asset-id";
import { isDebugLog, REMOTE_TARGET } from "../../../../lib/env";
import { onCapture } from "../../../../lib/listen";
import { createMutable } from "../../../../lib/mutable";
import { emitted, routedMemo } from "../../../../lib/routed";
import { goToUrl, routeToString, urlLinkProps } from "../../../../lib/routes";
import { aiCreatorAvailable } from "../../../../ui/ai-creator/ai-creator";
import { AssetCard } from "../../../../ui/asset-card/asset-card";
import { assetId, firstResource } from "../../../../ui/asset-card/asset-fields";
import { ButtonRect } from "../../../../ui/button-rect/button-rect";
import { FaIcon } from "../../../../ui/fa-icon/fa-icon";
import { InputSearch } from "../../../../ui/input-search/input-search";
import { InputSelect } from "../../../../ui/input-select/input-select";
import { InputSelectOption } from "../../../../ui/input-select-option/input-select-option";
import { MenuKebab } from "../../../../ui/menu-kebab/menu-kebab";
import { MenuLine } from "../../../../ui/menu-line/menu-line";
import { ModalConfirm } from "../../../../ui/modal-confirm/modal-confirm";
import { PageFooter } from "../../../../ui/page-footer/page-footer";
import { PageHeader } from "../../../../ui/page-header/page-header";
import { PlayerPopup } from "../../../../ui/player-popup/player-popup";
import { createClicked, deleteAsset, duplicateClicked, loadFirstPage, loadMore, searchChanged } from "./actions";
import { AssetGallery } from "./asset-gallery";
import { AssetGalleryCreate } from "./asset-gallery-create";
import { createGalleryState, hasMore, hasNoAiCreations, VISIBLE_ASSETS, type GalleryState, type VisibleAssets } from "./state";
import { assetTypeName } from "./strings";

const STR_BACK = "Back to Jigzi Studio";
const STR_SEARCH = "Search";
const STR_VISIBLE_ASSETS: Readonly<Record<VisibleAssets, string>> = {
  All: "Show all",
  Published: "Show published",
  Draft: "Show drafts",
  AiCreations: "Show AI Creations",
};
const STR_NO_AI_CREATIONS = "No AI Creations yet. JIGs you build with the AI Creator will show up here.";
const STR_NO_AI_CREATIONS_FOUND = "None of your AI Creations has a name like that.";
const STR_DELETE_TITLE = "Warning";
const STR_DELETE_CONTENT = "Are you sure you want to delete this?";
const STR_DELETE_CONTENT_WARNING_1 = "Deleting in Jigzi is ";
const STR_DELETE_CONTENT_WARNING_2 = "permanent";
const STR_DELETE_CONTENT_WARNING_3 = " and cannot be undone.";
const STR_DELETE_CONFIRM = "Yes, delete";
const STR_DELETE_CANCEL = "Don't delete";
const STR_LOAD_MORE = "See more";

interface GalleryProps {
  /** Read once. */
  readonly assetType: AssetType;
  /** What the filter shows at first; read once. */
  readonly visibleAssets?: VisibleAssets | undefined;
}

export function Gallery(props: GalleryProps): JSX.Element {
  const state = createGalleryState(props.assetType, props.visibleAssets);
  analyticsEvent("Asset Gallery Load");
  loadFirstPage(state);
  const playing = routedMemo(() => {
    const id = state.playAsset.signal();
    return id === null ? undefined : { id, options: defaultPlayerOptionsFromId(id, "Draft") };
  });
  // A task that runs when the page goes away runs to its end (gallery/dom.rs:69).
  return (
    <span>
      <PageHeader activePage="create" />
      <Show when={state.confirmDelete.signal()} keyed>
        {(id) => <DeleteQuestion state={state} id={id} />}
      </Show>
      <AssetGallery
        kind={state.assetType}
        assetDisplayName={assetTypeName(state.assetType)}
        back={
          <a data-slot="back" {...urlLinkProps(routeToString({ Asset: "Studio" }))}>
            <FaIcon icon="fa-regular fa-chevron-left" />
            {STR_BACK}
          </a>
        }
        createAsset={
          <AssetGalleryCreate
            assetName={assetTypeName(state.assetType)}
            host={{ "data-slot": "create-asset", "data-testid": "gallery.create", ref: onCapture("click", () => createClicked(state)) }}
          />
        }
        searchInput={
          <InputSearch
            placeholder={STR_SEARCH}
            onSearch={({ query }) => searchChanged(state, query)}
            host={{ "data-slot": "search-input" }}
          />
        }
        filters={<VisibleFilter state={state} />}
        recentItems={
          <>
            <For each={state.assets.signal()}>{(asset) => <GalleryCard state={state} asset={asset} />}</For>
            <Show when={hasNoAiCreations(state)}>
              <p data-slot="empty" role="status">
                {state.query.signal() === "" ? STR_NO_AI_CREATIONS : STR_NO_AI_CREATIONS_FOUND}
              </p>
            </Show>
          </>
        }
        loadMore={
          <Show when={hasMore(state)}>
            <ButtonRect
              color="blue"
              disabled={state.loader.isLoading()}
              host={{ "data-slot": "load-more", ref: onCapture("click", () => loadMore(state)) }}
            >
              {STR_LOAD_MORE}
            </ButtonRect>
          </Show>
        }
      />
      <PageFooter />
      <Show when={emitted(playing)} keyed>
        {({ id, options }) => <PlayerPopup assetId={id} playerOptions={options} onClose={() => state.playAsset.set(null)} />}
      </Show>
    </span>
  );
}

function DeleteQuestion(props: { state: GalleryState; id: AssetId }): JSX.Element {
  return (
    <ModalConfirm
      dangerous
      title={STR_DELETE_TITLE}
      cancelText={STR_DELETE_CANCEL}
      confirmText={STR_DELETE_CONFIRM}
      confirmIcon="core/menus/delete-white.svg"
      contentSlot={
        <div data-slot="content">
          <p>{STR_DELETE_CONTENT}</p>
          <p>
            {STR_DELETE_CONTENT_WARNING_1}
            <strong>{STR_DELETE_CONTENT_WARNING_2}</strong>
            {STR_DELETE_CONTENT_WARNING_3}
          </p>
        </div>
      }
      onCancel={() => props.state.confirmDelete.setNeq(null)}
      onConfirm={() => {
        const id = props.id;
        props.state.confirmDelete.setNeq(null);
        deleteAsset(props.state, id);
      }}
      host={{ "data-testid": "gallery.confirmDialog" }}
    />
  );
}

/** Everything, only what is published, only drafts, or only what the AI Creator built. */
function VisibleFilter(props: { state: GalleryState }): JSX.Element {
  const isAiAvailable = props.state.assetType === "jig" ? aiCreatorAvailable() : undefined;
  const options = (): readonly VisibleAssets[] =>
    VISIBLE_ASSETS.filter((option) => option !== "AiCreations" || isAiAvailable?.signal() === true || props.state.visibleAssets.signal() === option);
  return (
    <InputSelect
      value={STR_VISIBLE_ASSETS[props.state.visibleAssets.signal()]}
      host={{ "data-slot": "filters" }}
    >
      <For each={options()}>
        {(option) => (
          <InputSelectOption
            selected={props.state.visibleAssets.signal() === option}
            onSelected={({ selected }) => {
              if (!selected) return;
              props.state.visibleAssets.set(option);
              loadFirstPage(props.state);
            }}
          >
            {STR_VISIBLE_ASSETS[option]}
          </InputSelectOption>
        )}
      </For>
    </InputSelect>
  );
}

function GalleryCard(props: { state: GalleryState; asset: Asset }): JSX.Element {
  const id = (): AssetId => assetId(props.asset);
  // The listener is in the capture phase, so it also sees the clicks in the card's menu, which open nothing.
  // The page is not loaded again, so what waits unsaved in the editor is still there.
  const cardClicked = (event: MouseEvent): void => {
    const { target } = event;
    if (target instanceof Element && target.closest('[data-slot="menu"]') !== null) return;
    analyticsEvent("Asset Gallery Edit", { "Asset ID": assetIdUuid(id()) });
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    goToUrl(editUrl(id()));
  };
  return (
    <a
      data-slot="recent-items"
      data-testid="gallery.card"
      data-asset-id={assetIdUuid(id())}
      href={editUrl(id())}
      ref={onCapture("click", cardClicked, { passive: false })}
    >
      <AssetCard asset={props.asset} bottomIndicator="Status" dense menu={<CardMenu state={props.state} asset={props.asset} />} />
    </a>
  );
}

function CardMenu(props: { state: GalleryState; asset: Asset }): JSX.Element {
  const visible = createMutable(false);
  const id = (): AssetId => assetId(props.asset);
  const line = { "data-testid": "gallery.cardMenuItem" } as const;
  return (
    <MenuKebab visible={visible.signal()} testId="gallery.cardMenu" host={{ "data-slot": "menu" }}>
      <MenuLine icon="edit" host={{ ...line, ref: onCapture("click", () => goToUrl(editUrl(id()))) }} />
      <Show when={!("resource" in props.asset)}>
        <MenuLine icon="play" host={{ ...line, ref: onCapture("click", () => props.state.playAsset.set(id())) }} />
      </Show>
      {/* A resource without content has neither line. */}
      <Show when={firstResource(props.asset)}>
        {(resource) => <MenuLine icon="view" host={{ ...line, ref: onCapture("click", () => viewResource(getLink(resource()))) }} />}
      </Show>
      <MenuLine
        icon="duplicate"
        host={{
          ...line,
          ref: onCapture("click", () => {
            visible.set(false);
            duplicateClicked(props.state, id());
          }),
        }}
      />
      <MenuLine icon="delete" host={{ ...line, ref: onCapture("click", () => props.state.confirmDelete.setNeq(id())) }} />
    </MenuKebab>
  );
}

function viewResource(link: string): void {
  // log::info!: only the local and sandbox builds have a logger.
  if (isDebugLog(REMOTE_TARGET)) console.info(JSON.stringify(link));
  window.open(link, "_BLANK");
}

/** get_asset_link: the editor's first page. */
function editUrl(id: AssetId): string {
  return routeToString(editRoute(id));
}

function editRoute(id: AssetId): Route {
  if ("jigId" in id) return { Asset: { Edit: { Jig: [id.jigId, "Landing"] } } };
  if ("resourceId" in id) return { Asset: { Edit: { Resource: [id.resourceId, "Landing"] } } };
  if ("playlistId" in id) return { Asset: { Edit: { Playlist: [id.playlistId, "Landing"] } } };
  return { Asset: { Edit: { Course: [id.courseId, "Landing"] } } };
}

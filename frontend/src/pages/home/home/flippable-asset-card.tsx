// An asset as a card that turns to a back with its details and what can be done with it
// (frontend/apps/crates/entry/home/src/home/dom/flippable_asset_card.rs).
//
// Consumers: the strips and the search results of the home page. Cases: flippable-asset-card.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { AdditionalResource, Asset, CategoryId, LiteModule, ResourceType, UserId } from "../../../contract/index";
import { getLink, publishedAtString } from "../../../lib/asset";
import { panic } from "../../../lib/crash";
import { onCapture } from "../../../lib/listen";
import { getCategoryLabelLookup, getResourceTypes } from "../../../lib/metadata";
import { createMutable } from "../../../lib/mutable";
import { routedOnSettled } from "../../../lib/routed";
import { routeToString } from "../../../lib/routes";
import { AssetCard } from "../../../ui/asset-card/asset-card";
import { assetAuthorId, assetAuthorName, assetDisplayName, assetId, assetPremium, assetType, firstResource } from "../../../ui/asset-card/asset-fields";
import { ButtonEmpty } from "../../../ui/button-empty/button-empty";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { ButtonRectIcon } from "../../../ui/button-rect-icon/button-rect-icon";
import { FaButton } from "../../../ui/fa-button/fa-button";
import { FaIcon } from "../../../ui/fa-icon/fa-icon";
import { ModuleThumbnail } from "../../../ui/module-thumbnail/module-thumbnail";
import { ShareAsset } from "../../../ui/share-asset/share-asset";
import { countView, editRoute, toggleLike, trackAction } from "./card-actions";
import { assetAdditionalResources, assetCategories, assetDescription, assetIsLiked, assetPublishedAt } from "./card-fields";
import { HomeSearchResult } from "./home-search-result";
import { HomeSearchResultCategory } from "./home-search-result-category";
import { HomeSearchResultDetails } from "./home-search-result-details";
import { SearchSnippet } from "./search-snippet";

const STR_SHARE = "Share";
const STR_EDIT = "Edit";
const STR_LIKE = "Like";
const STR_PLAY = "Play";
const STR_VIEW = "View";
const STR_NO_RESOURCE = "Error 😞";

export interface FlippableAssetCardProps {
  /** These are read once: a card shows one asset for its lifetime. */
  asset: Asset;
  /** Who is signed in. */
  userId: UserId | null;
  onPlay: () => void;
}

export function FlippableAssetCard(props: FlippableAssetCardProps): JSX.Element {
  const { asset, userId } = props;
  const kind = assetType(asset);
  if (kind === "course") return panic("not yet implemented");
  const flipped = createMutable(false);
  const publishedAt = assetPublishedAt(asset);
  const author = { name: assetAuthorName(asset), id: assetAuthorId(asset) };
  const hasAuthor = author.name !== null && author.id !== null;
  const categories = assetCategories(asset);
  const resources = assetAdditionalResources(asset);
  return (
    <HomeSearchResult
      kind={kind}
      name={assetDisplayName(asset)}
      premium={assetPremium(asset)}
      flipped={flipped.signal()}
      publishedAt={publishedAt === null ? "" : publishedAtString(publishedAt, false)}
      // Legacy behavior: without an author the link is there, empty
      // (elements/src/entry/home/home/search-results/search-result.ts:430, PB-Q-home-17).
      authorName={hasAuthor ? (author.name ?? "") : ""}
      authorLink={hasAuthor ? routeToString({ Community: { Members: { Member: author.id ?? "" } } }) : ""}
      description={assetDescription(asset)}
      showAdditionalResources={resources.length > 0 && kind !== "resource"}
      front={<AssetCard asset={asset} bottomIndicator="AuthorName" host={{ "data-slot": "front" }} />}
      thumbnails={"jig" in asset ? <Thumbnails asset={asset} modules={asset.jig.jigData.modules} /> : undefined}
      snippet={"jig" in asset ? <SearchSnippet jig={asset.jig} /> : undefined}
      categories={categories.length > 0 ? <Categories ids={categories} /> : undefined}
      additionalResources={<AdditionalResources resources={resources} />}
      actions={
        <>
          <Share asset={asset} onActiveChange={(active) => flipped.set(active)} />
          {/* Legacy behavior: signed out, an asset that has no author gets the link to edit it
              (frontend/apps/crates/entry/home/src/home/dom/flippable_asset_card.rs:155, PB-Q-home-18). */}
          <Show when={author.id === userId} fallback={<Like asset={asset} />}>
            <a
              data-slot="actions"
              title={STR_EDIT}
              href={routeToString(editRoute(assetId(asset)))}
              ref={onCapture("click", () => trackAction("edit", asset))}
            >
              <FaIcon icon="fa-light fa-pencil" />
            </a>
          </Show>
        </>
      }
      playButton={kind === "resource" ? <View asset={asset} /> : <Play asset={asset} onPlay={props.onPlay} />}
      host={{ "data-slot": "results", ...(kind === "jig" ? { "data-testid": "search.jigResults" } : {}) }}
    />
  );
}

function Thumbnails(props: { asset: Asset; modules: readonly LiteModule[] }): JSX.Element {
  return (
    <For each={props.modules}>
      {(module) => <ModuleThumbnail assetId={assetId(props.asset)} module={module} fallback="Asset" draftOrLive="live" host={{ "data-slot": "thumbnails" }} />}
    </For>
  );
}

function Categories(props: { ids: readonly CategoryId[] }): JSX.Element {
  // Without text until the metadata has loaded.
  const labels = createMutable<ReadonlyMap<CategoryId, string>>(new Map());
  routedOnSettled(() => {
    void getCategoryLabelLookup().then((lookup) => labels.set(lookup));
  });
  return (
    <HomeSearchResultDetails host={{ "data-slot": "categories" }}>
      <div data-slot="items">
        <For each={props.ids}>{(id) => <HomeSearchResultCategory label={labels.signal().get(id) ?? ""} />}</For>
      </div>
    </HomeSearchResultDetails>
  );
}

function AdditionalResources(props: { resources: readonly AdditionalResource[] }): JSX.Element {
  const types = createMutable<readonly ResourceType[]>([]);
  routedOnSettled(() => {
    if (props.resources.length > 0) void getResourceTypes().then((known) => types.set(known));
  });
  return (
    <For each={props.resources}>
      {(resource) => (
        <a data-slot="additional-resources" target="_BLANK" title={resource.displayName} href={getLink(resource)}>
          <FaIcon icon="fa-light fa-file" />{" "}
          {types.signal().find((type) => type.id === resource.resourceTypeId)?.display_name ?? ""}
        </a>
      )}
    </For>
  );
}

function Share(props: { asset: Asset; onActiveChange: (active: boolean) => void }): JSX.Element {
  const { asset } = props;
  return (
    <ShareAsset
      asset={asset}
      onActiveChange={(active) => props.onActiveChange(active)}
      anchor={
        <ButtonEmpty
          host={{
            title: STR_SHARE,
            style: { height: "32px", width: "32px", display: "inline-grid", "place-content": "center" },
            ref: onCapture("click", () => trackAction("share", asset)),
          }}
        >
          <FaIcon icon="fa-light fa-share-nodes" host={{ style: { "font-size": "16px" } }} />
        </ButtonEmpty>
      }
      host={{ "data-slot": "actions" }}
    />
  );
}

function Like(props: { asset: Asset }): JSX.Element {
  const { asset } = props;
  const liked = createMutable(assetIsLiked(asset));
  return (
    <FaButton
      icon={liked.signal() ? "fa-solid fa-heart" : "fa-regular fa-heart"}
      host={{
        "data-slot": "actions",
        title: STR_LIKE,
        style: { color: liked.signal() ? "var(--dark-red-2)" : "var(--main-blue)" },
        ref: onCapture("click", () => toggleLike(assetId(asset), liked)),
      }}
    />
  );
}

function Play(props: { asset: Asset; onPlay: () => void }): JSX.Element {
  const { asset } = props;
  const play = onCapture("click", () => {
    props.onPlay();
    trackAction("play", asset);
  });
  return (
    <ButtonRectIcon color="red" size="regular" iconBeforePath="search/cards/play.svg" testId="search.resultPlay" host={{ "data-slot": "play-button", ref: play }}>
      {STR_PLAY}
    </ButtonRectIcon>
  );
}

function View(props: { asset: Asset }): JSX.Element {
  const { asset } = props;
  const resource = firstResource(asset);
  if (resource === undefined || !("resource" in asset)) return <span data-slot="play-button">{STR_NO_RESOURCE}</span>;
  const view = onCapture("click", () => {
    trackAction("play", asset);
    countView(asset.resource.id);
  });
  return (
    <ButtonRect color="red" size="regular" href={getLink(resource)} target="_BLANK" host={{ "data-slot": "play-button", ref: view }}>
      {STR_VIEW}
    </ButtonRect>
  );
}

// The card of one asset in a list: thumbnail, name, counts, ages, language, and a bottom row the caller chooses.
//
// Owns: components/src/asset_card/mod.rs (render_asset_card) and the element it renders,
// elements/src/core/asset/asset-card.ts. The like button slot is not here: no page fills it (PB-Q-_shared-chrome-37).
// Consumers: the galleries, home and community lists, classroom, likes, post-publish.
import type { JSX } from "@solidjs/web";
import { createSignal, Show } from "solid-js";
import type { AgeRange as AgeRangeMeta, Asset, ResourceType } from "../../contract/index";
import { ageRange } from "../../lib/ages";
import { getAgeRanges, getResourceTypes } from "../../lib/metadata";
import { onCapture } from "../../lib/listen";
import { routedOnSettled } from "../../lib/routed";
import { routeToString } from "../../lib/routes";
import { AgeRange } from "../age-range/age-range";
import { FaButton } from "../fa-button/fa-button";
import { FaIcon } from "../fa-icon/fa-icon";
import { hostAttrs, type HostProps } from "../host";
import { ImgUi } from "../img-ui/img-ui";
import { ModuleThumbnail } from "../module-thumbnail/module-thumbnail";
import { ShareAsset } from "../share-asset/share-asset";
import {
  assetAgeRanges,
  assetAuthorId,
  assetAuthorName,
  assetCover,
  assetDisplayName,
  assetId,
  assetLanguage,
  assetLikes,
  assetLiveUpToDate,
  assetPlays,
  assetPremium,
  assetPrivacyLevel,
  assetType,
  firstResource,
} from "./asset-fields";
import styles from "./asset-card.module.css";

const STR_PLAYED = "Plays";
const STR_VIEWED = "Views";
const STR_LIKED = "Likes";
const STR_UNIT = "Unit";
const STR_UNITS = "Units";
const STR_HOURS = "h";
const STR_MINUTES = "min";
const STR_DRAFT = "Draft";
const STR_PRIVATE = "Private";
const STR_UNLISTED = "Unlisted";

/** AssetCardBottomIndicator of components/src/asset_card/mod.rs. */
export type AssetCardBottomIndicator = "Hide" | "Author" | "AuthorName" | "Status";

/** render_asset_card's asset and AssetCardConfig. A card shows one asset for its lifetime. */
export interface AssetCardProps {
  readonly asset: Asset;
  /** Default "Hide". */
  readonly bottomIndicator?: AssetCardBottomIndicator;
  /** Default false. */
  readonly dense?: boolean;
  /** The consumer provides its own card borders. Default false. */
  readonly borderless?: boolean;
  /** The menu slot; its root carries `data-slot="menu"`. */
  readonly menu?: JSX.Element;
  /** A badge in the card's middle indicator, for JIGs (which have none of their own). */
  readonly jigBadge?: string;
  /** AssetCardConfig.slot is `host={{ "data-slot": "..." }}`. */
  readonly host?: HostProps;
}

/** Whether a click on a card was on its menu or its share button. A link around the card that listens in the capture phase gets it first. */
export function isOnCardButton(event: Event): boolean {
  return event.target instanceof Element && event.target.closest('[data-slot="menu"], [data-share]') !== null;
}

/** The menu's clicks and pointerdowns stay inside it: they reach neither the card nor the link around it. */
function keepInMenu(event: Event): void {
  event.preventDefault();
  event.stopPropagation();
}

export function AssetCard(props: AssetCardProps): JSX.Element {
  const indicator = (): AssetCardBottomIndicator => props.bottomIndicator ?? "Hide";
  const root = hostAttrs("AssetCard", styles["host"], () => props.host);
  return (
    <span
      {...root}
      data-kind={assetType(props.asset)}
      data-dense={props.dense === true ? "" : undefined}
      data-borderless={props.borderless === true ? "" : undefined}
      data-show-bottom-indicator={indicator() === "Hide" ? undefined : ""}
      data-has-middle-indicator={hasMiddleIndicator(props.asset, props.jigBadge) ? "" : undefined}
    >
      <span class={styles["slotMenu"]} onClick={keepInMenu} onPointerDown={keepInMenu}>
        {props.menu}
      </span>
      <div class={styles["premium"]}>
        <Show when={assetPremium(props.asset)}>
          <ImgUi path="icons/pro-icon.svg" />
        </Show>
      </div>
      <ModuleThumbnail
        assetId={assetId(props.asset)}
        module={assetCover(props.asset)}
        fallback="Asset"
        draftOrLive="live"
        host={{ "data-slot": "image" }}
      />
      <div class={styles["middle"]}>
        <MiddleIndicator asset={props.asset} jigBadge={props.jigBadge} />
      </div>
      <div class={styles["whiteSection"]}>
        <h3 class={styles["name"]}>{assetDisplayName(props.asset)}</h3>
        <div class={styles["playedLiked"]}>
          <Count label={"resource" in props.asset ? STR_VIEWED : STR_PLAYED} count={assetPlays(props.asset)} />
          <Show when={assetPlays(props.asset) !== 0 && assetLikes(props.asset) !== 0}>
            <div class={styles["playedLikedDivider"]} />
          </Show>
          <Count label={STR_LIKED} count={assetLikes(props.asset)} />
        </div>
        <div class={styles["agesLanguage"]}>
          <Show when={"course" in props.asset ? props.asset.course.courseData.duration : undefined} fallback={<Show when={!("course" in props.asset)}><Ages asset={props.asset} /></Show>}>
            {(minutes) => (
              <div class={[styles["language"], styles["duration"]]}>
                <FaIcon icon="fa-light fa-clock" /> <span>{durationText(minutes())}</span>
              </div>
            )}
          </Show>
          <div class={styles["language"]}>
            <FaIcon icon="fa-light fa-globe" /> <span>{assetLanguage(props.asset)}</span>
          </div>
        </div>
      </div>
      <div class={styles["bottomIndicator"]}>
        <Show when={indicator() === "Author"}>
          <AuthorLink asset={props.asset} />
        </Show>
        <Show when={indicator() === "AuthorName"}>
          <Show when={assetAuthorName(props.asset) !== null}>
            <span data-slot="bottom-indicator">{assetAuthorName(props.asset)}</span>
          </Show>
        </Show>
        <Show when={indicator() === "Status"}>
          <Status asset={props.asset} />
        </Show>
      </div>
    </span>
  );
}

function Count(props: { label: string; count: number }): JSX.Element {
  return (
    <Show when={props.count !== 0}>
      <div>
        {props.label} <span class={styles["count"]}>{props.count}</span>
      </div>
    </Show>
  );
}

/** Such as "1 h 30 min". */
function durationText(minutes: number): string {
  const [hours, rest] = [Math.floor(minutes / 60), minutes % 60];
  return [hours === 0 ? "" : `${hours} ${STR_HOURS}`, rest === 0 ? "" : `${rest} ${STR_MINUTES}`].filter((part) => part !== "").join(" ");
}

function hasMiddleIndicator(asset: Asset, jigBadge: string | undefined): boolean {
  if ("jig" in asset) return jigBadge !== undefined;
  return !("resource" in asset) || firstResource(asset) !== undefined;
}

const units = (list: readonly unknown[]): string => `${list.length} ${list.length === 1 ? STR_UNIT : STR_UNITS}`;

function middleIndicatorText(asset: Asset, jigBadge: string | undefined, resourceTypes: readonly ResourceType[] | undefined): string {
  if ("jig" in asset) return jigBadge ?? "";
  if ("playlist" in asset) return units(asset.playlist.playlistData.items);
  if ("course" in asset) return units(asset.course.courseData.units);
  const typeId = firstResource(asset)?.resourceTypeId;
  return resourceTypes?.find((type) => type.id === typeId)?.display_name ?? "";
}

function MiddleIndicator(props: { asset: Asset; jigBadge: string | undefined }): JSX.Element {
  // The name of a resource's type is empty until the metadata has loaded.
  const [resourceTypes, setResourceTypes] = createSignal<readonly ResourceType[] | undefined>(undefined);
  routedOnSettled(() => {
    if (firstResource(props.asset) === undefined) return;
    void getResourceTypes().then((types) => setResourceTypes(types));
  });
  return (
    <Show when={hasMiddleIndicator(props.asset, props.jigBadge)}>
      <span data-slot="middle-indicator">{middleIndicatorText(props.asset, props.jigBadge, resourceTypes())}</span>
    </Show>
  );
}

function Ages(props: { asset: Asset }): JSX.Element {
  const [ages, setAges] = createSignal<readonly AgeRangeMeta[] | undefined>(undefined);
  routedOnSettled(() => {
    void getAgeRanges().then((ranges) => setAges(ranges));
  });
  return (
    <Show when={ages()}>
      {(ranges) => {
        const range = () => ageRange(ranges(), assetAgeRanges(props.asset));
        return <AgeRange icon="entry/jig/play/sidebar/age.svg" from={range()[0]} to={range()[1]} host={{ "data-slot": "ages" }} />;
      }}
    </Show>
  );
}

// A card is often inside a link of its own, whose listener would take the click.
function AuthorLink(props: { asset: Asset }): JSX.Element {
  const author = (): { name: string; href: string } | undefined => {
    const id = assetAuthorId(props.asset);
    const name = assetAuthorName(props.asset);
    return id === null || name === null ? undefined : { name, href: routeToString({ Community: { Members: { Member: id } } }) };
  };
  return (
    <Show when={author()}>
      {(shown) => (
        <a data-slot="bottom-indicator" href={shown().href}>
          {shown().name}
        </a>
      )}
    </Show>
  );
}

function Status(props: { asset: Asset }): JSX.Element {
  return (
    <>
      <Show when={!assetLiveUpToDate(props.asset)}>
        <span data-slot="bottom-indicator">
          <FaIcon icon="fa-regular fa-memo" />
          {STR_DRAFT}
        </span>
      </Show>
      <Show when={assetPrivacyLevel(props.asset) !== "public"}>
        <span data-slot="bottom-indicator">
          <FaIcon icon="fa-regular fa-eye-slash" />
          {assetPrivacyLevel(props.asset) === "unlisted" ? STR_UNLISTED : STR_PRIVATE}
        </span>
      </Show>
      {/* A click on the share button does not follow the link around the card. */}
      <div data-slot="bottom-indicator" data-share="" class={styles["share"]} ref={onCapture("click", (event) => event.preventDefault(), { passive: false })}>
        <ShareAsset asset={props.asset} anchor={<FaButton icon="fa-regular fa-share-nodes" />} />
      </div>
    </>
  );
}

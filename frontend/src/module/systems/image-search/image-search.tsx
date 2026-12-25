// The image search of the editors' sidebars: source, filters, upload and search text on top, then the recent images and
// the results, each of them clicked or dragged onto a drop target (components/src/image/search/dom.rs).
//
// Owns: ImageSearch, the view of createImageSearch (state.ts). Consumers: the Image tab of the cards editor, the
// background pickers, every other editor sidebar that adds an image.
// Cases: image-search.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import type { ImageType, WebImageSearchItem } from "../../../contract/index";
import { unwrapJi } from "../../../lib/crash";
import { onCapture } from "../../../lib/listen";
import type { MediaLibOptions } from "../../../lib/path";
import { canUseImage } from "../../../lib/paywall";
import { routedOnCleanup, routedOnSettled } from "../../../lib/routed";
import { trim } from "../../../lib/trim";
import { hostAttrs, type HostProps } from "../../../ui/host";
import { ImgJi } from "../../../ui/img-ji/img-ji";
import { ImgUi } from "../../../ui/img-ui/img-ui";
import { InputCheckbox } from "../../../ui/input-checkbox/input-checkbox";
import { InputSearch } from "../../../ui/input-search/input-search";
import { dialogImageTheme } from "../../../ui/paywall-dialog/paywall-dialog";
import { attach, clearSelected, fetchInitData, loadNextPage, logError, onWebImageClick, release, search, setSelected, uploadFile } from "./actions";
import { openGenerate } from "./generate/actions";
import { ImageGenerate } from "./generate/image-generate";
import { ImageGenerateCard } from "./generate/image-generate-card";
import { ImageSearchFilters } from "./image-search-filters";
import { ImageSearchStyleOption } from "./image-search-style-option";
import { ImageSearchUpload } from "./image-search-upload";
import { ImageSelect } from "./image-select";
import { generatedMode, imageSearchKindLabel, stickerMode, webMode, type ImageSearchState, type PremiumableImage, type SearchMode } from "./state";
import { IMAGE_SEARCH_DATA_TRANSFER, imageDataTransferToJson, type ImageDataTransfer } from "./types";

const STR_LOADING = "Loading...";
const STR_SHOW_ONLY_BACKGROUNDS = "Only background";
const STR_DONT_INCLUDE_BACKGROUND = "No backgrounds";
const STR_WEB = "Web";
const STR_JIGZI = "Jigzi";
const STR_GENERATED = "Generated";
const STR_SEARCH = "Search";
const STR_UPLOAD = "Upload";
const STR_PREMIUM_IMAGES = `
                        Looking to access our premium themes and images?
                        Upgrade now for UNLIMITED premium assets.
                    `;

const LIBRARY: Readonly<Record<PremiumableImage["lib"], MediaLibOptions>> = { Global: "global", User: "user", Web: "web" };

const SOURCE_NAMES: Readonly<Record<SearchMode["kind"], string>> = { Sticker: STR_JIGZI, Web: STR_WEB, Generated: STR_GENERATED };

/** ImageType::enabled_types with to_str (shared/rust/src/domain/search.rs:61-77). */
const WEB_IMAGE_TYPES: readonly { readonly type: ImageType; readonly label: string }[] = [
  { type: "all", label: "All" },
  { type: "photo", label: "Photo" },
  { type: "illustration", label: "Illustration" },
  { type: "vector", label: "Vector" },
];

export interface ImageSearchProps {
  state: ImageSearchState;
  /** What stands beside the title; built when the image search has loaded (render_with_action). */
  action?: (() => JSX.Element) | undefined;
  host?: HostProps | undefined;
}

export function ImageSearch(props: ImageSearchProps): JSX.Element {
  const state = untrack(() => props.state);
  routedOnSettled(() => attach(state));
  routedOnCleanup(() => release(state));
  const root = hostAttrs("ImageSearch", undefined, () => props.host);
  return (
    <span {...root}>
      <Show when={state.styles.signal() !== null} fallback={<p>{STR_LOADING}</p>}>
        <Picker state={state} action={props.action} />
      </Show>
    </span>
  );
}

/** render_picker: the search, or "Generate with AI" in its place while that is open. */
function Picker(props: Pick<ImageSearchProps, "state" | "action">): JSX.Element {
  const state = untrack(() => props.state);
  const { generate } = state;
  if (generate === null) return <LoadedImageSearch state={state} action={props.action} />;
  const isClosed = (): boolean => generate.step.signal() === "Closed";
  return (
    <>
      {/* Hidden rather than removed, so it keeps its results. */}
      <div style={{ display: isClosed() ? undefined : "none" }}>
        <LoadedImageSearch state={state} action={props.action} />
      </div>
      <Show when={!isClosed()}>
        <ImageGenerate state={generate} search={state} />
      </Show>
    </>
  );
}

/** Which message stands in place of the user's generated images, if there are none to show. */
function noGenerated(state: ImageSearchState): "none" | "not-found" | undefined {
  const mode = state.searchMode.signal();
  if (mode.kind !== "Generated" || mode.images.signal().length > 0 || state.loader.isLoading()) return undefined;
  return trim(state.query.signal()) === "" ? "none" : "not-found";
}

/** render_loaded. */
function LoadedImageSearch(props: Pick<ImageSearchProps, "state" | "action">): JSX.Element {
  const state = untrack(() => props.state);
  const { kind, upload, filters } = state.options;
  const { generate } = state;
  const action = untrack(() => props.action);
  routedOnSettled(() => fetchInitData(state));

  // Legacy behavior: the second "Loading.." text (dom.rs:94-105) has no slot in the element, so it never shows
  // (frontend/apps/crates/components/src/image/search/dom.rs:94-105, PB-T070-image-search-loading-text-hidden).
  return (
    <ImageSelect
      label={imageSearchKindLabel(kind)}
      imageMode={kind === "Sticker" ? "image" : "background"}
      loading={state.loader.isLoading()}
      recent={state.recent && state.recentList.signal().length > 0}
      generated={state.searchMode.signal().kind === "Generated"}
      noGenerated={noGenerated(state)}
      onScrollEnd={() => loadNextPage(state)}
      generate={
        generate === null ? undefined : (
          <ImageGenerateCard mode={generate.mode} query={trim(state.query.signal())} host={{ "data-slot": "generate", ref: onCapture("click", () => openGenerate(generate, state.query.get())) }} />
        )
      }
      action={action === undefined ? undefined : <span data-slot="action">{action()}</span>}
      sourceOptions={kind === "Overlay" ? undefined : <SourceOptions state={state} />}
      upload={kind !== "Overlay" && upload ? <ImageSearchUpload label={STR_UPLOAD} onFile={(file) => uploadFile(state, file)} host={{ "data-slot": "upload" }} /> : undefined}
      filters={kind !== "Overlay" && filters ? <Filters state={state} /> : undefined}
      searchInput={
        <InputSearch
          placeholder={`${STR_SEARCH} ${SOURCE_NAMES[state.searchMode.signal().kind]}`}
          onSearch={({ query }) => {
            state.query.set(query);
            search(state);
          }}
          testId="imageSearch.input"
          host={{ "data-slot": "search-input" }}
        />
      }
      recentSlot={
        <For each={state.recentList.signal()}>
          {(image) => <LibraryImage state={state} image={{ ...image, isPremium: false }} slot="recent" />}
        </For>
      }
      images={
        <>
          {kind === "Sticker" ? undefined : (
            <ImgUi
              path={`module/_common/edit/widgets/sidebar/image-select/clear-image-${kind === "Background" ? "background" : "overlay"}.svg`}
              host={{ "data-slot": "images", "data-testid": "imageSearch.clear", ref: onCapture("click", () => clearSelected(state)) }}
            />
          )}
          <Show when={state.searchMode.signal()} keyed>
            {(mode) => <Results state={state} mode={mode} />}
          </Show>
        </>
      }
    />
  );
}

function Results(props: { state: ImageSearchState; mode: SearchMode }): JSX.Element {
  const mode = untrack(() => props.mode);
  return mode.kind === "Web" ? (
    <For each={mode.images.signal()}>{(image) => <WebImage state={props.state} image={image} />}</For>
  ) : (
    <For each={mode.images.signal()}>{(image) => <LibraryImage state={props.state} image={image} slot="images" />}</For>
  );
}

/** The payload a drop target reads. */
function setDragData(event: DragEvent, data: ImageDataTransfer): void {
  if (event.dataTransfer === null) {
    logError("no data transfer - use a real computer!!!");
    return;
  }
  // Legacy behavior: dropEffect was also set to "all", which is no drop effect and which browsers ignore
  // (frontend/apps/crates/components/src/image/search/dom.rs:182, PB-T070-image-drag-drop-effect-all).
  event.dataTransfer.setData(IMAGE_SEARCH_DATA_TRANSFER, imageDataTransferToJson(data));
}

/** render_image. */
function LibraryImage(props: { state: ImageSearchState; image: PremiumableImage; slot: "recent" | "images" }): JSX.Element {
  const { state, image, slot } = untrack(() => ({ state: props.state, image: props.image, slot: props.slot }));
  const { id, lib, kind, isPremium } = image;
  const refused = (): boolean => {
    if (canUseImage(isPremium)) return false;
    dialogImageTheme(STR_PREMIUM_IMAGES);
    return true;
  };
  const host: HostProps = {
    "data-slot": slot,
    ref: [
      onCapture("click", () => {
        if (!refused()) setSelected(state, { id, lib, kind });
      }),
      // Legacy behavior: the drag of a refused image goes on, without the payload
      // (frontend/apps/crates/components/src/image/search/dom.rs:170-177, PB-T070-image-drag-premium-continues).
      onCapture("dragstart", (event) => {
        if (!refused()) setDragData(event, { Image: { id, lib, kind } });
      }),
    ],
  };
  return (
    <ImgJi size="thumb" lib={LIBRARY[lib]} id={id} kind={kind} premium={isPremium} host={{ ...host, "data-testid": slot === "recent" ? "imageSearch.recentImage" : "imageSearch.result" }} />
  );
}

/** render_web_image. */
function WebImage(props: { state: ImageSearchState; image: WebImageSearchItem }): JSX.Element {
  const { state, image } = untrack(() => ({ state: props.state, image: props.image }));
  return (
    <img
      data-slot="images"
      data-testid="imageSearch.result"
      loading="lazy"
      src={image.thumbnail_url}
      ref={[onCapture("click", () => onWebImageClick(state, image.url)), onCapture("dragstart", (event) => setDragData(event, { Web: image.url }))]}
    />
  );
}

function SourceOptions(props: { state: ImageSearchState }): JSX.Element {
  const state = untrack(() => props.state);
  const pick = (mode: SearchMode): void => {
    state.searchMode.set(mode);
    search(state);
  };
  // Legacy behavior: the first two values are swapped; nothing reads them
  // (frontend/apps/crates/components/src/image/search/dom.rs:228,245, PB-T070-image-search-source-values).
  return (
    <>
      <label data-slot="source-options">
        <input type="radio" name="type" value="web" style={{ margin: "0" }} checked={state.searchMode.signal().kind === "Sticker"} ref={onCapture("change", () => pick(stickerMode()))} />
        {STR_JIGZI}
      </label>
      <label data-slot="source-options">
        <input type="radio" name="type" value="stickers" style={{ margin: "0" }} checked={state.searchMode.signal().kind === "Web"} ref={onCapture("change", () => pick(webMode()))} />
        {STR_WEB}
      </label>
      <label data-slot="source-options">
        <input type="radio" name="type" value="generated" style={{ margin: "0" }} checked={state.searchMode.signal().kind === "Generated"} ref={onCapture("change", () => pick(generatedMode()))} />
        {STR_GENERATED}
      </label>
    </>
  );
}

function Filters(props: { state: ImageSearchState }): JSX.Element {
  const state = untrack(() => props.state);
  // Legacy behavior: every new result builds the filters anew, so the panel closes and the selected styles look
  // unselected while they still filter; the next click on one selects it again and changes nothing
  // (frontend/apps/crates/components/src/image/search/dom.rs:295-306, PB-T070-image-search-filters-reset).
  return (
    <span data-slot="filters">
      <Show when={state.searchMode.signal()} keyed>
        {(mode) => {
          if (mode.kind === "Generated") return undefined;
          return mode.kind === "Sticker" ? <StickerFilters state={state} /> : <WebFilters state={state} />;
        }}
      </Show>
    </span>
  );
}

function StickerFilters(props: { state: ImageSearchState }): JSX.Element {
  const state = untrack(() => props.state);
  return (
    <ImageSearchFilters
      backgroundCheckbox={
        <InputCheckbox
          label={state.options.kind === "Sticker" ? STR_DONT_INCLUDE_BACKGROUND : STR_SHOW_ONLY_BACKGROUNDS}
          checked={state.checkboxChecked.signal()}
          onToggle={({ value }) => {
            state.checkboxChecked.set(value);
            search(state);
          }}
          testId="imageSearch.onlyBackground"
          host={{ "data-slot": "background-checkbox" }}
        />
      }
      styleOptions={
        <For each={unwrapJi(state.styles.get())}>
          {(style) => (
            <ImageSearchStyleOption
              label={style.display_name}
              onToggle={({ value }) => {
                if (value) state.selectedStyles.add(style.id);
                else state.selectedStyles.delete(style.id);
                search(state);
              }}
              host={{ "data-slot": "style-options" }}
            />
          )}
        </For>
      }
    />
  );
}

function WebFilters(props: { state: ImageSearchState }): JSX.Element {
  const state = untrack(() => props.state);
  return (
    <ImageSearchFilters
      styleOptions={
        <For each={WEB_IMAGE_TYPES}>
          {({ type, label }) => (
            <ImageSearchStyleOption
              label={label}
              selected={state.selectedImageType.signal() === type}
              onToggle={() => {
                state.selectedImageType.set(state.selectedImageType.get() === type ? null : type);
                search(state);
              }}
              host={{ "data-slot": "style-options" }}
            />
          )}
        </For>
      }
    />
  );
}

// The image search page (admin/src/images/search/dom.rs). Consumer: pages/admin/router. Cases: search.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { RouteImageSearchQuery } from "../../../../contract/index";
import { onCapture } from "../../../../lib/listen";
import { routedEffect, routedMemo, emitted } from "../../../../lib/routed";
import { goToUrl, routeToString } from "../../../../lib/routes";
import { ButtonRect } from "../../../../ui/button-rect/button-rect";
import { DropdownUnderlined, type DropdownUnderlinedHandle } from "../../../../ui/dropdown-underlined/dropdown-underlined";
import { ImgJi } from "../../../../ui/img-ji/img-ji";
import { PaginationWidget } from "../../../../ui/pagination-widget/pagination-widget";
import { WindowLoaderBlock } from "../../../../ui/window-loader-block/window-loader-block";
import { hiddenLimits } from "../search-query";
import { clearHiddenLimits, filterPublished, goToPage, search, searchText } from "./actions";
import { ImageSearchPublishFilter, type PublishFilterMode } from "./image-search-publish-filter";
import { ImageSearch } from "./image-search";
import { SearchImageCell } from "./search-image-cell";
import { createSearchState, filterValue, imagesOf } from "./state";

const FILTERS: readonly (readonly [PublishFilterMode, boolean | null])[] = [["all", null], ["published", true], ["saved", false]];

const STR_LIMITED = "This search is also limited by: ";
const STR_CLEAR = "Clear";

export interface ImageSearchPageProps {
  /** Read once: the router makes a new page for another URL. */
  query: RouteImageSearchQuery | null;
}

export function ImageSearchPage(props: ImageSearchPageProps): JSX.Element {
  const state = createSearchState(props.query);
  routedEffect(
    () => ({ query: state.query.signal() }),
    ({ query }) => search(state, query),
  );
  const images = routedMemo(() => imagesOf(state));
  let filter: DropdownUnderlinedHandle | undefined;
  const pagination = (slot: string): JSX.Element => (
    <PaginationWidget
      page={(state.query.signal().page ?? 0) + 1}
      total={state.response.signal()?.pages ?? 0}
      onChange={({ value }) => goToPage(state, Number(value))}
      host={{ "data-slot": slot }}
    />
  );
  return (
    <span>
      <ImageSearch
        count={state.response.signal()?.total_image_count}
        query={state.query.signal().q}
        onSearch={({ query }) => searchText(state, query)}
        onAdd={() => goToUrl(routeToString({ Admin: "ImageAdd" }))}
        paginationTop={pagination("pagination-top")}
        publishFilter={
          <DropdownUnderlined value={filterValue(state)} handle={(api) => { filter = api; }} host={{ "data-slot": "publish-filter" }}>
            <For each={FILTERS}>
              {([mode, isPublished]) => (
                <ImageSearchPublishFilter
                  mode={mode}
                  host={{
                    "data-slot": "options",
                    ref: onCapture("click", () => {
                      filterPublished(state, isPublished);
                      filter?.setOpen(false);
                    }),
                  }}
                />
              )}
            </For>
          </DropdownUnderlined>
        }
        hiddenLimits={
          <Show when={hiddenLimits(state.query.signal()).length > 0}>
            <p>
              {STR_LIMITED}
              {hiddenLimits(state.query.signal()).join(", ")}
              {" "}
              <ButtonRect kind="text" color="blue" host={{ ref: onCapture("click", () => clearHiddenLimits(state)) }}>{STR_CLEAR}</ButtonRect>
            </p>
          </Show>
        }
        paginationBottom={pagination("pagination-bottom")}
      >
        <For each={emitted(images)}>
          {(image) => (
            <a data-slot="images" href={routeToString({ Admin: { ImageMeta: [image.id, false] } })}>
              <SearchImageCell
                name={image.name}
                isPublished={image.publish_at !== null}
                image={<ImgJi size="thumb" cacheBust id={image.id} kind={image.kind} host={{ "data-slot": "image" }} />}
              />
            </a>
          )}
        </For>
      </ImageSearch>
      <WindowLoaderBlock visible={state.loader.isLoading()} />
    </span>
  );
}

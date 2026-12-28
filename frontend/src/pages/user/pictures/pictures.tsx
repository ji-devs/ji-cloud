// The page of the user's own pictures: those they uploaded, and those they made with AI and used.
//
// Consumers: pages/user/router.tsx. Cases: pictures.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { UserImage } from "../../../contract/index";
import { handleCrash } from "../../../lib/crash";
import { limit } from "../../../lib/limits";
import { onCapture, onWindowCapture } from "../../../lib/listen";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { FaIcon } from "../../../ui/fa-icon/fa-icon";
import { ImgJi } from "../../../ui/img-ji/img-ji";
import { InputFile } from "../../../ui/input-file/input-file";
import { InputSearch } from "../../../ui/input-search/input-search";
import { PageHeader } from "../../../ui/page-header/page-header";
import { PageFailed } from "../../../ui/page-message/page-message";
import { ProgressBar } from "../../../ui/progress-bar/progress-bar";
import { STR_NO_NAME, addPictures, loadMore, loadPictures, openPicture } from "./actions";
import { PictureDialog } from "./picture-dialog";
import styles from "./pictures.module.css";
import { createPicturesState, type PicturesState } from "./state";

const STR_TITLE = "My pictures";
const STR_NOTE = "Use them in any activity: choose “My pictures” where you pick an image. Claude can use them too, when it makes a JIG for you.";
const STR_ADD = "Drop pictures here, or choose them";
const STR_ADD_DETAILS = (mb: number): string => `JPG, PNG or GIF, up to ${mb} MB each`;
const STR_ADDING = (done: number, total: number): string => (total === 1 ? "Adding your picture…" : `Adding picture ${done + 1} of ${total}…`);
const STR_SEARCH = "Search my pictures";
const STR_SEE_MORE = "See more";
const STR_LOADING = "Loading your pictures…";
const STR_EMPTY = "You don’t have any pictures yet. The ones you add here or in an activity show up on this page.";
const STR_NOT_FOUND = "None of your pictures match that search.";

export function PicturesPage(): JSX.Element {
  const state = createPicturesState();
  loadPictures(state);
  // The browser asks before a refresh or a closed tab stops the upload.
  onWindowCapture(
    "beforeunload",
    (event) => {
      if (state.upload.get() !== null) event.preventDefault();
    },
    { passive: false },
  );
  return (
    <div
      data-component="Pictures"
      // Or the browser would leave the page for a file that is dropped beside the box.
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => event.preventDefault()}
    >
      <PageHeader />
      <h1 class={styles["title"]}>{STR_TITLE}</h1>
      <Show when={state.pictures.signal() !== "Failed"} fallback={<PageFailed onRetry={() => loadPictures(state)} />}>
        <div class={styles["main"]}>
          <p class={styles["note"]}>{STR_NOTE}</p>
          <AddPictures state={state} />
          <PictureList state={state} />
        </div>
      </Show>
      <Show when={state.open.signal()} keyed>
        {(open) => <PictureDialog state={state} open={open} />}
      </Show>
    </div>
  );
}

function AddPictures(props: { readonly state: PicturesState }): JSX.Element {
  const { state } = props;
  return (
    <Show
      when={state.upload.signal()}
      fallback={
        <InputFile
          accept="image/*"
          multiple
          onFiles={(files) => void addPictures(state, files).then(undefined, handleCrash)}
          wrapperClass={styles["add"]}
          testId="pictures.add"
        >
          <FaIcon icon="fa-light fa-image" host={{ class: styles["addIcon"] }} />
          <span class={styles["addText"]}>{STR_ADD}</span>
          <span class={styles["addDetails"]}>{STR_ADD_DETAILS(limit("pictureMb"))}</span>
        </InputFile>
      }
    >
      {(upload) => (
        <div class={[styles["add"], styles["adding"]]} role="status">
          <span class={styles["addText"]}>{STR_ADDING(upload().done, upload().total)}</span>
          <ProgressBar progress="infinite" color="blue" host={{ class: styles["progress"] }} />
        </div>
      )}
    </Show>
  );
}

function PictureList(props: { readonly state: PicturesState }): JSX.Element {
  const { state } = props;
  const pictures = (): readonly UserImage[] => {
    const list = state.pictures.signal();
    return list === null || list === "Failed" ? [] : list;
  };
  const isSearch = (): boolean => state.query.signal().trim() !== "";
  const message = (): string | undefined => {
    if (state.pictures.signal() === null) return STR_LOADING;
    if (pictures().length > 0 || state.loader.isLoading()) return undefined;
    return isSearch() ? STR_NOT_FOUND : STR_EMPTY;
  };
  return (
    <>
      <Show when={pictures().length > 0 || isSearch()}>
        <InputSearch
          placeholder={STR_SEARCH}
          value={state.query.signal()}
          onSearch={({ query }) => {
            state.query.set(query);
            loadPictures(state);
          }}
          testId="pictures.search"
          host={{ class: styles["search"] }}
        />
      </Show>
      <Show when={message()}>{(text) => <p class={styles["message"]}>{text()}</p>}</Show>
      <ul class={styles["list"]}>
        <For each={pictures()}>
          {(picture) => (
            <li>
              <button type="button" class={styles["picture"]} data-testid="pictures.picture" ref={onCapture("click", (event) => { if (event.currentTarget instanceof HTMLElement) openPicture(state, picture, event.currentTarget); })}>
                <span class={styles["frame"]}>
                  <ImgJi lib="user" size="thumb" id={picture.id} kind={picture.kind} host={{ class: styles["image"] }} />
                </span>
                <span class={styles["name"]} dir="auto">
                  {picture.name === "" ? STR_NO_NAME : picture.name}
                </span>
              </button>
            </li>
          )}
        </For>
      </ul>
      <Show when={state.hasMore.signal()}>
        <ButtonRect color="blue" kind="outline" disabled={state.loader.isLoading()} host={{ class: styles["more"], ref: onCapture("click", () => loadMore(state)) }}>
          {STR_SEE_MORE}
        </ButtonRect>
      </Show>
    </>
  );
}

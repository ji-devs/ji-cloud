// The page of one image: its picture, its texts, and one section of its data at a time (admin/src/images/meta/dom.rs).
// Consumer: pages/admin/router. Cases: meta.test.tsx.
import type { JSX } from "@solidjs/web";
import { Match, Show, Switch } from "solid-js";
import { onCapture } from "../../../../lib/listen";
import { emitted, routedMemo } from "../../../../lib/routed";
import { goToUrl, routeToString } from "../../../../lib/routes";
import { ButtonRect } from "../../../../ui/button-rect/button-rect";
import { ImgJi } from "../../../../ui/img-ji/img-ji";
import { InputCheckbox } from "../../../../ui/input-checkbox/input-checkbox";
import { InputTextUnderline } from "../../../../ui/input-text-underline/input-text-underline";
import { InputTextareaUnderline } from "../../../../ui/input-textarea-underline/input-textarea-underline";
import { ModalConfirm } from "../../../../ui/modal-confirm/modal-confirm";
import { PageFailed, PageNotFound } from "../../../../ui/page-message/page-message";
import { WindowLoaderBlock } from "../../../../ui/window-loader-block/window-loader-block";
import { emptyQuery } from "../search-query";
import { changeDescription, changeName, deleteImage, goToSection, loadInitial, publish, replaceFile, startAiSession, togglePremium } from "./actions";
import { ImageMetaContainer } from "./image-meta-container";
import { ImageMetaHeader } from "./image-meta-header";
import { ImageMetaSectionAiEdit } from "./sections/ai-edit/ai-edit";
import { ImageMetaSectionCategories } from "./sections/categories/categories";
import { ImageMetaSectionGeneral } from "./sections/general/general";
import { ImageMetaSectionSummary } from "./sections/summary/summary";
import { createMetaState } from "./state";

const STR_REPLACE = "Replace";
const STR_DELETE = "Delete";
const STR_PREMIUM = "Premium";
const STR_IMAGE_NAME = "Image name";
const STR_DESCRIPTION = "Image description";
const STR_NEXT = "Next";
const STR_PUBLISH = "Publish";
const STR_AI_EDIT = "Edit a copy with AI";
const STR_AI_EDIT_HELP = "Makes a copy to edit. This image and the jigs that use it stay as they are.";
const STR_DELETE_TITLE = "Warning";
const STR_DELETE_CONTENT = "Are you sure you want to delete this image?";
const STR_DELETE_CONFIRM = "Yes, delete";
const STR_DELETE_CANCEL = "Don't delete";

export interface ImageMetaPageProps {
  /** Read once: the router makes a new page for another URL. */
  id: string;
  isNew: boolean;
}

export function ImageMetaPage(props: ImageMetaPageProps): JSX.Element {
  const state = createMetaState(props.id, props.isNew);
  loadInitial(state);
  const add = (): void => goToUrl(routeToString({ Admin: "ImageAdd" }));
  // Boxed: each set makes the section anew, also to the one that shows. A discard that ends after "Back to image" reads the
  // list of copies again that way.
  const shown = routedMemo(() => ({ section: state.section.signal() }));
  const next = (): void => {
    const section = state.section.get();
    if (section === "general") state.section.set("categories");
    else if (section === "categories") state.section.set("summary");
    else if (section === "summary") publish(state);
  };
  return (
    <span>
      <WindowLoaderBlock visible={state.loader.isLoading() || state.tasks.isRunning()} />
      <Switch>
        <Match when={state.failure.signal() === "missing"}><PageNotFound /></Match>
        <Match when={state.failure.signal() === "failed"}><PageFailed onRetry={() => loadInitial(state)} /></Match>
      </Switch>
      <Show when={state.loaded.signal()} keyed>
        {({ image, categories, metadata, tags }) => (
          <ImageMetaContainer
            section={state.section.signal()}
            host={{ "data-testid": "aiBoundary.imagePage" }}
            header={
              <ImageMetaHeader
                section={state.section.signal()}
                onSection={(section) => goToSection(state, section)}
                onAdd={add}
                onPublish={() => publish(state)}
                onSearch={({ query }) => goToUrl(routeToString({ Admin: { ImageSearch: emptyQuery(query) } }))}
              />
            }
            image={<ImgJi size="thumb" cacheBust id={image.id.signal()} kind={image.kind.signal()} host={{ "data-slot": "image", style: { width: "100%" } }} />}
            replace={<ButtonRect kind="text" color="blue" host={{ "data-slot": "replace", ref: onCapture("click", () => state.fileInput?.click()) }}>{STR_REPLACE}</ButtonRect>}
            delete={<ButtonRect kind="text" color="blue" host={{ "data-slot": "delete", ref: onCapture("click", () => state.deleteModal.setNeq(true)) }}>{STR_DELETE}</ButtonRect>}
            premium={<InputCheckbox label={STR_PREMIUM} checked={image.isPremium.signal()} onToggle={({ value }) => togglePremium(state, image, value)} host={{ "data-slot": "premium" }} />}
            description={
              <>
                <InputTextUnderline label={STR_IMAGE_NAME} value={image.name.signal()} onChange={({ value }) => changeName(state, image, value)} host={{ "data-slot": "description" }} />
                <InputTextareaUnderline label={STR_DESCRIPTION} value={image.description.signal()} onChange={({ value }) => changeDescription(state, image, value)} host={{ "data-slot": "description" }} />
              </>
            }
            aiEdit={
              <div data-slot="ai-edit">
                <Show when={state.section.signal() === "summary" && image.kind.signal() !== "gif" && state.aiAvailable.signal()}>
                  <div style={{ "margin-bottom": "20px" }}>
                    <ButtonRect kind="outline" color="blue" testId="aiBoundary.imageAiStart" host={{ ref: onCapture("click", () => startAiSession(state)) }}>{STR_AI_EDIT}</ButtonRect>
                    <div style={{ "font-size": "13px", color: "var(--dark-gray-5)", "margin-top": "6px" }}>{STR_AI_EDIT_HELP}</div>
                  </div>
                </Show>
              </div>
            }
            next={
              <div data-slot="next">
                {/* The source's Publish is not offered here while a copy is edited. */}
                <Show when={state.section.signal() === "ai-edit" ? undefined : state.section.signal()} keyed>
                  {(section) => <ButtonRect color="red" host={{ ref: onCapture("click", next) }}>{section === "summary" ? STR_PUBLISH : STR_NEXT}</ButtonRect>}
                </Show>
              </div>
            }
            right={
              <>
                <div data-slot="right">
                  <Show when={emitted(shown)} keyed>
                    {({ section }) => (
                      <Switch>
                        <Match when={section === "general"}><ImageMetaSectionGeneral meta={state} image={image} metadata={metadata} tags={tags} /></Match>
                        <Match when={section === "categories"}><ImageMetaSectionCategories meta={state} image={image} categories={categories} /></Match>
                        <Match when={section === "summary"}><ImageMetaSectionSummary meta={state} image={image} metadata={metadata} categories={categories} tags={tags} /></Match>
                        <Match when={section === "ai-edit" && state.sessionId.get()} keyed>
                          {(sessionId) => <ImageMetaSectionAiEdit meta={state} image={image} sessionId={sessionId} />}
                        </Match>
                      </Switch>
                    )}
                  </Show>
                </div>
                <input
                  type="file"
                  accept="image/*"
                  style={{ display: "none" }}
                  ref={(element) => {
                    state.fileInput = element;
                    onCapture("change", () => {
                      const file = element.files?.[0];
                      if (file !== undefined) replaceFile(state, image, file);
                      // Choosing the same file again fires another change.
                      element.value = "";
                    })(element);
                  }}
                />
              </>
            }
            modal={
              <Show when={state.deleteModal.signal()}>
                <ModalConfirm
                  dangerous
                  title={STR_DELETE_TITLE}
                  content={STR_DELETE_CONTENT}
                  cancelText={STR_DELETE_CANCEL}
                  confirmText={STR_DELETE_CONFIRM}
                  confirmIcon="core/menus/delete-white.svg"
                  onCancel={() => state.deleteModal.setNeq(false)}
                  onConfirm={() => {
                    state.deleteModal.setNeq(false);
                    deleteImage(state);
                  }}
                  host={{ "data-slot": "modal" }}
                />
              </Show>
            }
          />
        )}
      </Show>
    </span>
  );
}

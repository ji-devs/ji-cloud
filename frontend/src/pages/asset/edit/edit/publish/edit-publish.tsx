// The layout of the publish form (elements/src/entry/asset/edit/publish/publish.ts). Consumer: pre-publish.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { hostAttrs } from "../../../../../ui/host";
import styles from "./edit-publish.module.css";

const STR_HEADER_FIRST = "Publish your";
const STR_HEADER_SECOND = "This information helps users find your";
const STR_SAVED_AS_DRAFT = "✓ Saved to My JIGs as a draft";
const STR_RESOURCES_1 = "Add resources for teachers to use with this ";

export interface EditPublishProps {
  readonly assetDisplayName: string;
  /** The additional resources are under the heading and not in a column of their own. */
  readonly resourceOnTop: boolean;
  /** An Assess & Review JIG: the pill at the top right. */
  readonly savedAsDraft: boolean;
  readonly editCover: JSX.Element;
  readonly img: JSX.Element;
  /** The switches below the picture. */
  readonly publicSwitches: JSX.Element;
  readonly name: JSX.Element;
  readonly description: JSX.Element;
  readonly language: JSX.Element;
  readonly age: JSX.Element;
  readonly duration: JSX.Element;
  readonly categoriesSelect: JSX.Element;
  readonly categoryLabels: JSX.Element;
  readonly resources: JSX.Element;
  readonly publishLater: JSX.Element;
  readonly publish: JSX.Element;
}

export function EditPublish(props: EditPublishProps): JSX.Element {
  const root = hostAttrs("EditPublish", styles["host"], () => undefined);
  // The name is a text node of its own in the headings, so it is not kerned with the words around it.
  return (
    <span {...root} data-resource-on-top={props.resourceOnTop} data-saved-as-draft={props.savedAsDraft}>
      <div class={styles["mainWrapper"]}>
        <main class={styles["page"]}>
          <div class={styles["widthHolder"]}>
            <div class={styles["header"]}>
              <Show when={props.savedAsDraft}>
                <div class={styles["savedAsDraft"]}>{STR_SAVED_AS_DRAFT}</div>
              </Show>
              <h1 class={styles["title"]}>{STR_HEADER_FIRST} {props.assetDisplayName}!</h1>
              <h3 class={styles["subtitle"]}>{STR_HEADER_SECOND} {props.assetDisplayName}</h3>
              <Show when={props.resourceOnTop}>{props.resources}</Show>
            </div>
            <div class={styles["main"]}>
              <div class={styles["column1"]}>
                <div class={styles["imgWrapper"]}>
                  {props.editCover}
                  {props.img}
                </div>
                <div class={styles["public"]}>{props.publicSwitches}</div>
              </div>
              <div class={styles["column2"]}>
                {props.name}
                {props.description}
              </div>
              <div class={styles["column3"]}>
                {props.language}
                {props.age}
                {props.duration}
                <div class={styles["categories"]}>
                  {props.categoriesSelect}
                  {props.categoryLabels}
                </div>
              </div>
              <Show when={!props.resourceOnTop}>
                <div class={styles["additionalResources"]}>
                  <h4 class={styles["resourcesTitle"]}>{STR_RESOURCES_1}{props.assetDisplayName}.</h4>
                  {props.resources}
                </div>
              </Show>
            </div>
            <div class={styles["publish"]}>
              {props.publishLater}
              {props.publish}
            </div>
          </div>
        </main>
      </div>
    </span>
  );
}

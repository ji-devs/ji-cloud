// The top line of the image page: where in the page the admin is, "Add image", the search and "Publish"
// (elements/src/entry/admin/images/meta/header.ts). Consumer: meta.tsx.
//
// Legacy behavior: the section names look clickable and do nothing: nobody listened to their event
// (meta/dom.rs:102-117, PB-Q-admin-media-11).
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { ButtonRect } from "../../../../ui/button-rect/button-rect";
import { ButtonRectIcon } from "../../../../ui/button-rect-icon/button-rect-icon";
import { hostAttrs } from "../../../../ui/host";
import { InputSearch } from "../../../../ui/input-search/input-search";
import styles from "./image-meta-header.module.css";
import type { Section } from "./state";

const STR_ADD = "Add image";
const STR_TITLE = "Label Images";
const STR_PUBLISH = "Publish";
const STR_SECTIONS: Record<Section, string> = { general: "General", categories: "Categories", summary: "Summary", "ai-edit": "Edit a copy with AI" };
const TABS: readonly Section[] = ["general", "categories", "summary"];

export interface ImageMetaHeaderProps {
  section: Section;
  onAdd: () => void;
  onPublish: () => void;
  onSearch: (detail: { query: string }) => void;
}

export function ImageMetaHeader(props: ImageMetaHeaderProps): JSX.Element {
  const root = hostAttrs("ImageMetaHeader", undefined, () => ({ "data-slot": "header" }));
  const tab = (section: Section): JSX.Element => <div class={[styles["tab"], { [styles["tabSelected"] ?? ""]: props.section === section }]}>{STR_SECTIONS[section]}</div>;
  return (
    <span {...root}>
      <aside class={styles["top"]}>
        <div class={styles["left"]}>
          <div class={styles["title"]}>{STR_TITLE}</div>
          <div class={styles["tabs"]}>
            <For each={TABS}>
              {(section) => (
                <>
                  {tab(section)}
                  <Show when={section !== "summary" || props.section === "ai-edit"}>
                    <div>&gt;</div>
                  </Show>
                </>
              )}
            </For>
            <Show when={props.section === "ai-edit"}>{tab("ai-edit")}</Show>
          </div>
        </div>
        <div class={styles["right"]}>
          <ButtonRectIcon size="small" color="blue" iconBefore="plus" host={{ onClick: () => props.onAdd() }}>{STR_ADD}</ButtonRectIcon>
          <InputSearch value="" onSearch={(detail) => props.onSearch(detail)} />
          {/* The old color "orange" had no rule: white text without a background (header.ts:141-146). */}
          <ButtonRect size="small" color="black" host={{ onClick: () => props.onPublish() }}>{STR_PUBLISH}</ButtonRect>
        </div>
      </aside>
    </span>
  );
}

// The top line of the image page: where in the page the admin is, "Add image", the search and "Publish"
// (elements/src/entry/admin/images/meta/header.ts). A name of a section shows it. Consumer: meta.tsx.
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
  onSection: (section: Section) => void;
  onAdd: () => void;
  onPublish: () => void;
  onSearch: (detail: { query: string }) => void;
}

export function ImageMetaHeader(props: ImageMetaHeaderProps): JSX.Element {
  const root = hostAttrs("ImageMetaHeader", undefined, () => ({ "data-slot": "header" }));
  const tab = (section: Section): JSX.Element => (
    <button data-shadow type="button" class={[styles["tab"], { [styles["tabSelected"] ?? ""]: props.section === section }]} aria-current={props.section === section ? "step" : undefined} onClick={() => props.onSection(section)}>
      {STR_SECTIONS[section]}
    </button>
  );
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
          {/* It would publish the original, not the copy that is being edited. */}
          <Show when={props.section !== "ai-edit"}>
            <ButtonRect size="regular" color="blue" host={{ onClick: () => props.onPublish() }}>{STR_PUBLISH}</ButtonRect>
          </Show>
        </div>
      </aside>
    </span>
  );
}

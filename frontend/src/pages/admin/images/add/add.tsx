// Add an image: its kind, then a file (admin/src/images/add/dom.rs, elements/src/entry/admin/images/add/pages/landing.ts).
// Consumer: pages/admin/router. Cases: add.test.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import { onCapture } from "../../../../lib/listen";
import { createMutable } from "../../../../lib/mutable";
import { goToUrl, routeToString } from "../../../../lib/routes";
import { hostAttrs } from "../../../../ui/host";
import { InputSearch } from "../../../../ui/input-search/input-search";
import { WindowLoaderBlock } from "../../../../ui/window-loader-block/window-loader-block";
import { emptyQuery } from "../search-query";
import { addFile, setKind, type ImageKind } from "./actions";
import styles from "./add.module.css";
import { ButtonAdd } from "./button-add";
import { createAddState } from "./state";

const STR_TITLE = "Add Images";
const STR_SELECT = "Select an image kind:";
const STR_OPTIONS: readonly (readonly [ImageKind, string])[] = [["sticker", "Sticker"], ["canvas", "Canvas"]];

export function ImageAddPage(): JSX.Element {
  const root = hostAttrs("ImageAddPage", styles["host"], () => undefined);
  const state = createAddState();
  const kind = createMutable<ImageKind>("sticker");
  const choose = (value: ImageKind): void => {
    kind.set(value);
    setKind(state, value);
  };
  const fileField = (element: HTMLInputElement): void => {
    state.fileInput = element;
    onCapture("change", () => {
      const file = element.files?.[0];
      if (file !== undefined) addFile(state, file);
      // Choosing the same file again fires another change.
      element.value = "";
    })(element);
  };
  const onDrop = (event: DragEvent): void => {
    event.preventDefault();
    const file = event.dataTransfer?.files[0];
    if (file !== undefined) addFile(state, file);
  };
  return (
    <span {...root}>
      <aside class={styles["header"]}>
        <div class={styles["title"]}>{STR_TITLE}</div>
        <div class={styles["right"]}>
          <InputSearch value="" onSearch={({ query }) => goToUrl(routeToString({ Admin: { ImageSearch: emptyQuery(query) } }))} />
        </div>
      </aside>
      <article>
        <div class={styles["button"]}>
          <ButtonAdd
            host={{
              "data-slot": "button",
              ref: [
                onCapture("click", () => state.fileInput?.click()),
                onCapture("dragover", (event) => event.preventDefault(), { passive: false }),
                onCapture("drop", onDrop, { passive: false }),
              ],
            }}
          />
        </div>
        <div>
          <p>{STR_SELECT}</p>
          <div>
            <For each={STR_OPTIONS}>
              {([value, label]) => (
                <div>
                  <label>
                    <input data-shadow type="radio" name="img_kind" value={value} form="" checked={kind.signal() === value} onChange={() => choose(value)} />
                    {" "}
                    {label}
                  </label>
                </div>
              )}
            </For>
          </div>
        </div>
        <input ref={fileField} type="file" accept="image/*" style={{ display: "none" }} />
        <WindowLoaderBlock visible={state.loader.isLoading()} />
      </article>
    </span>
  );
}

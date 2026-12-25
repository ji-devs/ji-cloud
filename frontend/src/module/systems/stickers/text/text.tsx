// A rich text on the board of an editor: the text itself, or the Slate editor in its place while it is edited, with the
// transform box and the menu of the selected sticker.
//
// Owns: render_sticker_text of components/src/stickers/text/dom.rs:50-195.
// Consumers: stickers/stickers.tsx only. EDIT ONLY: React and Slate are reached from here (systems/text/wysiwyg.tsx).
// A player or a preview uses ./text-raw.tsx.
// Cases: text.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { onCapture } from "../../../../lib/listen";
import { emitted, routedMemo, routedOnSettled } from "../../../../lib/routed";
import { setTextEditorValue } from "../../text/state";
import { TextEditorWysiwyg } from "../../text/wysiwyg";
import { WysiwygOutputRenderer, type WysiwygOutputRendererHandle } from "../../text/wysiwyg-output-renderer";
import { px, transformBoxPx, transformPositionStyle } from "../../transform/state";
import { Transform } from "../../transform/transform";
import { selectIndex } from "../actions";
import type { BaseRenderOptions } from "../render-options";
import { isSelected, type Stickers } from "../state";
import { HighlightBox } from "./highlight-box";
import { MeasuredText } from "./measured-text";
import { TextMenu } from "./menu/menu";
import { shownValue, type Text } from "./state";

export interface TextRenderOptions {
  readonly base: BaseRenderOptions;
}

export interface StickerTextProps<T> {
  /** Everything here but `index` is read once. */
  stickers: Stickers<T>;
  /** The sticker's place in the list; null once it has left it. */
  index: () => number | null;
  text: Text;
  opts?: TextRenderOptions | undefined;
}

/** What a click on a text, and the start of editing, load into the editor. */
function loadIntoEditor(text: Text): void {
  const value = text.value.get();
  text.editor.lockedNotice.current = text.locked.get()?.notice ?? null;
  setTextEditorValue(text.editor, value === "" ? null : value);
}

export function StickerText<T>(props: StickerTextProps<T>): JSX.Element {
  const { stickers, index, text } = props;
  const opts: TextRenderOptions = props.opts ?? { base: { animations: false } };
  const isActive = (): boolean => isSelected(stickers, index);
  let measurer: WysiwygOutputRendererHandle | undefined;
  holdRef(text.measurerRef, () => measurer);

  const showRenderer = routedMemo(() => !isActive() || !text.isEditing.signal());
  // A new object at each emission: the box is made again when the selected sticker is selected again (dom.rs:66-75).
  const box = routedMemo(() => {
    const active = isActive();
    const editing = text.isEditing.signal();
    const editable = text.isEditable.signal();
    return active && !editing ? { editable } : null;
  });
  const isHighlighted = routedMemo(() => !(isActive() && !text.isEditing.signal()) && text.highlight.signal() && !text.isEditing.signal());

  return (
    <>
      <MeasuredText
        valueAsString={shownValue(text)}
        themeId={text.editor.themeId()}
        onSize={(size) => text.transform.size.set(size)}
        handle={(api) => { measurer = api; }}
      />
      <Show when={emitted(showRenderer) === true}>
        <ShownText stickers={stickers} index={index} text={text} />
      </Show>
      <Show when={emitted(showRenderer) === false}>
        <EditedText text={text} />
      </Show>
      <Show when={emitted(box)} keyed>
        {({ editable }) => (
          <Transform
            state={text.transform}
            resizeLevel="none"
            menu={editable ? () => <TextMenu stickers={stickers} index={index} text={text} opts={opts} /> : undefined}
          />
        )}
      </Show>
      <Show when={emitted(isHighlighted) === true}>
        <HighlightBox
          width={transformBoxPx(text.transform).width}
          height={transformBoxPx(text.transform).height}
          host={{
            style: {
              display: "block",
              ...transformPositionStyle(text.transform),
              width: px(transformBoxPx(text.transform).width),
              height: px(transformBoxPx(text.transform).height),
            },
          }}
        />
      </Show>
    </>
  );
}

/** after_inserted and after_removed of a renderer. Call it in the component's body. */
function holdRef(ref: Text["rendererRef"], renderer: () => WysiwygOutputRendererHandle | undefined): void {
  routedOnSettled(() => {
    ref.set(renderer() ?? null);
    return () => ref.set(null);
  });
}

function ShownText<T>(props: { stickers: Stickers<T>; index: () => number | null; text: Text }): JSX.Element {
  const { stickers, index, text } = props;
  let renderer: WysiwygOutputRendererHandle | undefined;
  holdRef(text.rendererRef, () => renderer);
  const onClick = (): void => {
    const at = index();
    if (at === null) return;
    loadIntoEditor(text);
    selectIndex(stickers, at);
  };
  return (
    <WysiwygOutputRenderer
      valueAsString={shownValue(text)}
      themeId={text.editor.themeId()}
      handle={(api) => { renderer = api; }}
      host={{
        "data-testid": "board.sticker",
        "data-sticker": "text",
        style: { cursor: "pointer", ...transformPositionStyle(text.transform) },
        ref: onCapture("click", onClick),
      }}
    />
  );
}

function EditedText(props: { text: Text }): JSX.Element {
  const { text } = props;
  loadIntoEditor(text);
  return (
    <div
      data-testid="board.textEditing"
      style={{ display: "block", border: "green dashed 1px", "box-sizing": "border-box", "align-self": "baseline", ...transformPositionStyle(text.transform) }}
    >
      <TextEditorWysiwyg editor={text.editor} />
    </div>
  );
}

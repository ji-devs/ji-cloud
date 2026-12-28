// A rich text on the board of an editor: the text itself, or the Slate editor in its place while it is edited, with the
// transform box and the menu of the selected sticker.
//
// Owns: render_sticker_text of components/src/stickers/text/dom.rs:50-195.
// Consumers: stickers/stickers.tsx only. EDIT ONLY: React and Slate are reached from here (systems/text/wysiwyg.tsx).
// A player or a preview uses ./text-raw.tsx.
// Cases: text.test.tsx.
import type { JSX } from "@solidjs/web";
import { createSignal, Show } from "solid-js";
import { onCapture } from "../../../../lib/listen";
import { emitted, routedEffect, routedMemo, routedOnSettled } from "../../../../lib/routed";
import { setTextEditorValue } from "../../text/state";
import { TextEditorWysiwyg } from "../../text/wysiwyg";
import { WysiwygOutputRenderer, type WysiwygOutputRendererHandle } from "../../text/wysiwyg-output-renderer";
import type { Pair } from "../../../../lib/stage";
import { px, transformBoxPx, transformPositionStyle } from "../../transform/state";
import { Transform } from "../../transform/transform";
import { selectIndex } from "../actions";
import { LinkBadge } from "../link/link-badge";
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
  const links = opts.base.links ?? null;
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

  const drawnSize = wrappedSize(text);
  const highlightSize = (): Pair => {
    const { width, height } = transformBoxPx(text.transform);
    return drawnSize() ?? [width, height];
  };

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
      {links === null ? undefined : <LinkBadge links={links} link={text.link.signal()} audio={text.audio.signal()} transform={text.transform} />}
      <Show when={emitted(box)} keyed>
        {({ editable }) => (
          <Transform
            state={text.transform}
            resizeLevel="none"
            drawnSize={drawnSize()}
            menu={editable ? () => <TextMenu stickers={stickers} index={index} text={text} opts={opts} /> : undefined}
          />
        )}
      </Show>
      <Show when={emitted(isHighlighted) === true}>
        <HighlightBox
          width={highlightSize()[0]}
          height={highlightSize()[1]}
          host={{
            style: {
              display: "block",
              ...transformPositionStyle(text.transform),
              width: px(highlightSize()[0]),
              height: px(highlightSize()[1]),
            },
          }}
        />
      </Show>
    </>
  );
}

/**
 * The size of a text that wraps because it reaches the canvas's right edge, in stage px; null for any other. Its place comes
 * from its size without that, which players use too.
 */
function wrappedSize(text: Text): () => Pair | null {
  const [drawn, setDrawn] = createSignal<Pair | null>(null);
  routedEffect(
    () => text.rendererRef.signal(),
    (renderer) => {
      if (renderer === null) return undefined;
      const { element } = renderer;
      const observer = new ResizeObserver(() => setDrawn([element.offsetWidth, element.offsetHeight]));
      observer.observe(element);
      return () => {
        observer.disconnect();
        setDrawn(null);
      };
    },
  );
  return () => {
    const size = drawn();
    return size === null || size[0] >= Math.floor(transformBoxPx(text.transform).width) ? null : size;
  };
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

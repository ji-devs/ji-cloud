// A rich text on the board while it is edited: the stored value, its place, its effects and what is shown of it.
//
// Owns: components/src/stickers/text/{state,actions}.rs.
// Consumers: stickers/state.ts, ./text.tsx, ./menu/menu.tsx, find-answer (canDelete, highlight, the renderer handles).
// No React is reachable from here.
// Cases: text.test.tsx.
import { createWysiwygValue, rethrowIfCrash, wysiwygRendererText, type Audio, type HoverAnimation, type StickerHidden, type StickerLink, type Text as RawText, type Transform } from "../../../../contract/index";
import { unwrapOkJi } from "../../../../lib/crash";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import type { TextEditor } from "../../text/state";
import { DEFAULT_ELEMENT } from "../../text/types";
import type { WysiwygOutputRendererHandle } from "../../text/wysiwyg-output-renderer";
import { notice } from "../../../../ui/toasts/toasts";
import { createTransformState, type TransformState } from "../../transform/state";

export interface TextLock {
  /** What an author is told who tries to write in it. */
  readonly notice: string;
  /** Whether a double-click opens it now, to be styled. */
  readonly canStyle: () => boolean;
}

export interface Text {
  /** The stored WysiwygValue string. */
  readonly value: Mutable<string>;
  readonly transform: TransformState;
  readonly hidden: Mutable<StickerHidden | null>;
  /** Where a click takes the student. */
  readonly link: Mutable<StickerLink | undefined>;
  /** Heard on a click. */
  readonly audio: Mutable<Audio | undefined>;
  readonly hoverAnimation: Mutable<HoverAnimation | null>;
  readonly editor: TextEditor;
  /** The text shown on the board; null while it is being edited or is not mounted. */
  readonly rendererRef: Mutable<WysiwygOutputRendererHandle | null>;
  /** The invisible copy the size is measured from. */
  readonly measurerRef: Mutable<WysiwygOutputRendererHandle | null>;
  readonly isEditing: Mutable<boolean>;
  readonly isEditable: Mutable<boolean>;
  /** Its letters are not the author's to write; null: they are. */
  readonly locked: Mutable<TextLock | null>;
  readonly canDelete: Mutable<boolean>;
  /** Marks the text with a dashed box while it is neither selected nor edited. */
  readonly highlight: Mutable<boolean>;
}

/** Text::new. A double click on the transform box starts editing. */
export function createText(editor: TextEditor, raw: RawText, onTransformFinished?: (transform: Transform) => void): Text {
  const isEditing = createMutable(false);
  const isEditable = createMutable(true);
  const locked = createMutable<TextLock | null>(null);
  return {
    value: createMutable(raw.value),
    transform: createTransformState(raw.transform, null, true, {
      onActionFinished: onTransformFinished,
      onDoubleClick: () => {
        if (!isEditable.get()) return;
        const lock = locked.get();
        if (lock === null || lock.canStyle()) isEditing.setNeq(true);
        else notice(lock.notice);
      },
    }),
    hidden: createMutable(raw.hidden),
    link: createMutable(raw.link),
    audio: createMutable(raw.audio),
    hoverAnimation: createMutable(raw.hover_animation),
    editor,
    rendererRef: createMutable<WysiwygOutputRendererHandle | null>(null),
    measurerRef: createMutable<WysiwygOutputRendererHandle | null>(null),
    isEditing,
    isEditable,
    locked,
    canDelete: createMutable(true),
    highlight: createMutable(false),
  };
}

export function textToRaw(text: Text): RawText {
  const link = text.link.get();
  const audio = text.audio.get();
  return {
    value: text.value.get(),
    transform: text.transform.transform.get(),
    hover_animation: text.hoverAnimation.get(),
    hidden: text.hidden.get(),
    ...(link === undefined ? {} : { link }),
    ...(audio === undefined ? {} : { audio }),
  };
}

/** The stored value to show in an editor: a text without a value is an empty line, which can be opened. */
export const shownValue = (text: Text): string => text.value.signal() || JSON.stringify(createWysiwygValue("", DEFAULT_ELEMENT));

/** Whether nothing of a stored value shows: no letters and no box colour. */
export function isInvisibleText(stored: string): boolean {
  if (stored === "") return true;
  try {
    const value: unknown = JSON.parse(stored);
    const hasBox = typeof value === "object" && value !== null && Boolean(Reflect.get(value, "boxColor"));
    return !hasBox && wysiwygRendererText(stored).trim() === "";
  } catch (error) {
    rethrowIfCrash(error);
    return false;
  }
}

/** Text::set_value */
export function setTextValue(text: Text, value: string): void {
  text.value.setNeq(value);
}

/** get_text_value: the letters alone, as the board shows them; null while no renderer is mounted. */
export function getTextValue(text: Text): string | null {
  const renderer = text.rendererRef.get();
  if (renderer === null) return null;
  return unwrapOkJi(readText(renderer));
}

function readText(renderer: WysiwygOutputRendererHandle): { ok: true; value: string } | { ok: false; error: unknown } {
  try {
    return { ok: true, value: renderer.getTextValue() };
  } catch (error) {
    rethrowIfCrash(error);
    return { ok: false, error };
  }
}

/** set_neq on `hidden`. */
export function setHidden(text: Text, hidden: StickerHidden | null): void {
  const now = text.hidden.get();
  if (!isSameHidden(now, hidden)) text.hidden.set(hidden);
}

export function isSameHidden(a: StickerHidden | null, b: StickerHidden | null): boolean {
  if (a === null || b === null) return a === b;
  if ("OnClick" in a) return "OnClick" in b && a.OnClick === b.OnClick;
  return "UntilClick" in b && a.UntilClick === b.UntilClick;
}

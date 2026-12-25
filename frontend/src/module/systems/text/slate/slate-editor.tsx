// The rich-text editor: the one Solid component that mounts React. It owns the value, the mount and unmount, and the
// translation between Slate and the text toolbar.
//
// Owns: elements/src/core/wysiwyg/wysiwyg-base.ts.
// Consumers: ../wysiwyg.tsx only (check-source refuses any other import of this directory, and React anywhere else).
// Legacy behavior: elements/src/core/wysiwyg/wysiwyg-base.ts:39-49,117-132 (PB-Q-text-07): the element had no shadow root, so its
// ::selection colour, its inline-block box and the box colour of the text never applied: the text gets its padding
// and its box colour only once it is shown by the output renderer.
// Cases: slate-editor.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import { createElement, type FocusEvent } from "react";
import { render as reactRender, unmountComponentAtNode } from "react-dom";
import { Node, Point, Transforms, type BaseSelection, type Descendant } from "slate";
import { createWysiwygValue, rethrowIfCrash, type ThemeId, type WysiwygElementType } from "../../../../contract/index";
import { createMutable } from "../../../../lib/mutable";
import { routedEffect, routedOnSettled } from "../../../../lib/routed";
import { themeConfig, wysiwygThemeVars } from "../../../../lib/themes";
import { registerKeyboardTarget } from "../../../../ui/hebrew-buttons/keyboard-target";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import type { WysiwygHandle } from "../state";
import { CONTROL_NAMES, DEFAULT_CONTROLLER_STATE, keyLevel, type ControlName, type ControlsChange, type ControlsReport } from "../types";
import { EditorBackbone } from "./editor-backbone";
import { EditorComponent } from "./editor-component";

// Legacy behavior: elements/src/core/wysiwyg/wysiwyg-base.ts:362-369 (PB-Q-text-08): this sheet is the document's, so while an editor is
// mounted a <p> of the page has no margin of its own: besides the editor's own these are
// "Loading..." of the image search and the names in the embed list.
// It never reached into a shadow root. A <p> that stood in one is left out here: by the component it is in, by the
// <dialog> of ui/confirm and ui/paywall-dialog, or by its own data-shadow. :where adds nothing to the weight of `p`, so a class still wins, as every rule of the page did.
const DOCUMENT_STYLES = `
p:where(:not([data-shadow], dialog *, ${[
  "AssessReviewBankPanel",
  "FileInput",
  "InputCheckbox",
  "OrDivider",
  "PageFooter",
  // The text of ui/share-asset.
  "PopupBody",
  "PreviewBody",
  "StepNav",
  "WysiwygOutputRenderer",
]
  .map((name) => `[data-component="${name}"] *`)
  .join(", ")})) { margin: 0px; }
span[type="H1"] { color: var(--h1-color); font-family: var(--h1-font); font-size: var(--h1-font-size); }
span[type="H2"] { color: var(--h2-color); font-family: var(--h2-font); font-size: var(--h2-font-size); }
span[type="P1"] { color: var(--p1-color); font-family: var(--p1-font); font-size: var(--p1-font-size); }
span[type="P2"] { color: var(--p2-color); font-family: var(--p2-font); font-size: var(--p2-font-size); }
`;

/** Where the focus may go without ending the editing. */
const KEEPS_EDITING = '[data-component="TextEditorControls"], [data-component="HebrewKeyboard"]';

export interface SlateEditorProps {
  themeId: ThemeId;
  /** The element type of an empty value. */
  elementDefault: WysiwygElementType;
  /** The editor is in the page and has not rendered: the value set here is the one it shows. */
  onMount: (handle: WysiwygHandle) => void;
  onUnmount: () => void;
  /** At each change in Slate, also of the selection alone. */
  onControlsChange: (report: ControlsReport) => void;
  /** The value changed: its stored string. */
  onChange: (value: string) => void;
  /** The focus left for something that is neither the toolbar nor the Hebrew keyboard. */
  onBlur: () => void;
  host?: HostProps | undefined;
}

/** The stored value as an object, whatever a saved string held. */
type StoredValue = Readonly<Record<string, unknown>>;

const isContent = (value: unknown): value is Descendant[] => Node.isNodeList(value);
const isRecord = (value: unknown): value is StoredValue => typeof value === "object" && value !== null;

/**
 * Calls a listener as dispatchEvent did: what it throws is one uncaught error and does not stop Slate or the caller.
 * The listeners are the Rust side, whose panics ended at the event.
 */
function dispatch(listener: () => void): void {
  const target = new EventTarget();
  target.addEventListener("call", listener);
  target.dispatchEvent(new Event("call"));
}

export function SlateEditor(props: SlateEditorProps): JSX.Element {
  const root = hostAttrs("SlateEditor", undefined, () => props.host);
  const backbone = new EditorBackbone();
  // Not what an empty value set later is: this first one has no element type (wysiwyg-base.ts:86-87, before
  // elementDefault is assigned).
  let value: StoredValue = createWysiwygValue("");
  let component: EditorComponent | undefined;
  let blurSelection: BaseSelection | undefined;
  let host!: HTMLElement;
  let wrapper!: HTMLElement;
  let editorRoot!: HTMLElement;
  let isAlive = false;
  /** Bumped by each write of the value once the first render is done. */
  const renders = createMutable(0);

  const setValue = (next: StoredValue): void => {
    value = next;
    if (isAlive) renders.update((count) => count + 1);
  };
  const pushToComponent = (): void => {
    const content = value["content"];
    if (isContent(content)) component?.setValue(content);
  };
  const editable = (): HTMLElement | null => host.querySelector<HTMLElement>("[contenteditable=true]");

  // Legacy behavior: elements/src/core/wysiwyg/wysiwyg-base.ts:63,225-228 (PB-Q-text-01): always the H1 variant, whatever the element of the text is. So the
  // toolbar shows the H1 size for an unstyled P1, and choosing that size removes the text's own.
  const getDefault = (key: ControlName): unknown => {
    const theme = themeConfig(props.themeId);
    const variant = theme.textEditor.h1;
    switch (key) {
      case "color":
        return theme.colors[variant.fontColor];
      // Legacy behavior: elements/src/core/wysiwyg/wysiwyg-base.ts:239-240 (PB-Q-text-04): the theme's list has single quotes and the toolbar's double ones, so
      // the theme's font never equals its default and is stored.
      case "font":
        return theme.fontFamilies[variant.fontFamily];
      case "fontSize":
        return variant.fontSize;
      default:
        return DEFAULT_CONTROLLER_STATE[key];
    }
  };

  const triggerValueChange = (): void => {
    const stored = JSON.stringify(value);
    dispatch(() => props.onChange(stored));
  };

  const triggerControlsChange = (): void => {
    const leaf = backbone.getSelectedLeaf();
    const element = backbone.getSelectedElement();
    const read = (key: ControlName): unknown => {
      const level = keyLevel(key);
      const node: unknown = level === "element" ? element : level === "leaf" ? leaf : value;
      const own: unknown = isRecord(node) ? node[key] : undefined;
      return own || (getDefault(key) ?? null);
    };
    const report: ControlsReport = {
      font: read("font"),
      element: read("element"),
      weight: read("weight"),
      align: read("align"),
      fontSize: read("fontSize"),
      color: read("color"),
      highlightColor: read("highlightColor"),
      boxColor: read("boxColor"),
      italic: read("italic"),
      underline: read("underline"),
    };
    dispatch(() => props.onControlsChange(report));
  };

  const onSlateChange = (content: Descendant[]): void => {
    if (!isAlive) return;
    triggerControlsChange();
    // Every keystroke is a change of the value; a move of the caret is none.
    const before = JSON.stringify(value);
    // The rest goes through JSON: a cleared box colour leaves the value here, and one set later comes last.
    const kept: unknown = JSON.parse(before);
    const next: StoredValue = { ...(isRecord(kept) ? kept : {}), content };
    if (JSON.stringify(next) !== before) {
      setValue(next);
      triggerValueChange();
    }
  };

  const onBlur = (event: FocusEvent): void => {
    blurSelection = backbone.editor.selection;
    const target = event.relatedTarget;
    if (isAlive && !(target instanceof Element && target.closest(KEEPS_EDITING) !== null)) dispatch(() => props.onBlur());
  };

  const reFocus = (): void => {
    if (!blurSelection) return;
    const element = editable();
    // Slate is gone after a render error: the control then changes nothing, not even the box colour.
    if (element === null) throw new TypeError("Cannot read properties of null (reading 'focus')");
    element.focus();
    Transforms.select(backbone.editor, blurSelection);
  };

  const emptyValue = (): StoredValue => createWysiwygValue("", untrack(() => props.elementDefault));

  const handle: WysiwygHandle = {
    setValueAsString: (stored) => {
      const next: unknown = stored === "" ? emptyValue() : JSON.parse(stored);
      // A stored string that is JSON but no object has no content; the mount then fails as Slate does.
      setValue(isRecord(next) ? next : {});
      pushToComponent();
    },
    clearValue: () => {
      setValue(emptyValue());
      pushToComponent();
    },
    selectAll: () => {
      const element = editable();
      const selection = window.getSelection();
      if (element === null || selection === null) throw new TypeError("no editor to select in");
      const range = document.createRange();
      range.selectNodeContents(element);
      selection.removeAllRanges();
      selection.addRange(range);
    },
    setControlValue: ({ key, value: chosen }: ControlsChange) => {
      reFocus();
      if (keyLevel(key) === "root") {
        setValue({ ...value, [key]: chosen });
        // Legacy behavior: elements/src/core/wysiwyg/wysiwyg-base.ts:183-189 (PB-Q-text-27): Slate does not know of this change, so the toolbar
        // hears of the new box colour only with the next change of the text or the selection.
        triggerValueChange();
      } else {
        backbone.setValue(key, key !== "element" && chosen === getDefault(key) ? undefined : chosen);
      }
      if (key === "element") {
        // Legacy behavior: elements/src/core/wysiwyg/wysiwyg-base.ts:194-200 (PB-Q-text-02): boxColor throws here, so italic and underline, which
        // come after it, stay.
        for (const other of CONTROL_NAMES) if (other !== "element") backbone.setValue(other, undefined);
      }
    },
  };

  routedOnSettled(() => {
    props.onMount(handle);
    const themeId = props.themeId;
    try {
      const content = value["content"];
      if (!isContent(content)) throw new Error("[Slate] initialValue is invalid! Expected a list of elements");
      reactRender(
        createElement(EditorComponent, {
          ref: (instance: EditorComponent | null) => { component = instance ?? undefined; },
          backbone,
          value: content,
          onChange: onSlateChange,
          onBlur,
        }),
        editorRoot,
      );
      isAlive = true;
      editable()?.setAttribute("data-testid", "moduleEditor.textEditor");
      editable()?.focus();
    } catch (error) {
      rethrowIfCrash(error);
      // Slate refused the stored value: one uncaught error and an empty box, as the rejected update was.
      isAlive = true;
      reportError(error);
    }
    setThemeVars(themeId);
    const removeTarget = registerKeyboardTarget(host, { setTextAtSelection, triggerBackspace });
    return () => {
      isAlive = false;
      removeTarget();
      props.onUnmount();
      // After the element has left the page: React takes no part in the focus changes of the removal.
      queueMicrotask(() => unmountComponentAtNode(editorRoot));
    };
  });

  const setThemeVars = (themeId: ThemeId): void => {
    for (const [name, text] of wysiwygThemeVars(themeId)) host.style.setProperty(name, text);
  };

  // Legacy behavior: elements/src/core/wysiwyg/wysiwyg-base.ts:124-132 (PB-Q-text-30): each render copies the host's variables onto the wrapper BEFORE a new theme
  // changes them. So after a keystroke a theme change does not show in the text until the next one.
  let shownTheme: ThemeId | undefined;
  routedEffect(
    () => ({ themeId: props.themeId, render: renders.signal() }),
    ({ themeId }) => {
      const isFirst = shownTheme === undefined;
      const isNewTheme = themeId !== shownTheme;
      shownTheme = themeId;
      if (isFirst) return;
      wrapper.setAttribute("style", host.style.cssText);
      if (isNewTheme) setThemeVars(themeId);
    },
  );

  function setTextAtSelection(text: string): void {
    const { selection } = backbone.editor;
    if (selection) Transforms.insertText(backbone.editor, text, { at: selection });
  }

  function triggerBackspace(): void {
    const { selection } = backbone.editor;
    if (!selection) return;
    if (Point.equals(selection.anchor, selection.focus)) backbone.editor.deleteBackward("character");
    else Transforms.delete(backbone.editor, { at: selection });
  }

  return (
    <span {...root} ref={(element) => { host = element; }} data-testid="text.editor">
      <style>{DOCUMENT_STYLES}</style>
      <div ref={(element) => { wrapper = element; }}>
        <div ref={(element) => { editorRoot = element; }} />
      </div>
    </span>
  );
}

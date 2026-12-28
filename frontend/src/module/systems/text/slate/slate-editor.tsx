// The rich-text editor: the one Solid component that mounts React. It owns the value, the mount and unmount, and the
// translation between Slate and the text toolbar.
//
// Owns: elements/src/core/wysiwyg/wysiwyg-base.ts.
// Consumers: ../wysiwyg.tsx only (check-source refuses any other import of this directory, and React anywhere else).
// Cases: slate-editor.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import { createElement, type FocusEvent } from "react";
import { render as reactRender, unmountComponentAtNode } from "react-dom";
import { Node, Point, Range, Transforms, type BaseSelection, type Descendant } from "slate";
import { ReactEditor } from "slate-react";
import { createWysiwygValue, rethrowIfCrash, type ThemeId, type WysiwygElementType } from "../../../../contract/index";
import { onCapture, onWindowCapture } from "../../../../lib/listen";
import { routedEffect, routedOnSettled } from "../../../../lib/routed";
import { themeConfig, wysiwygThemeVars } from "../../../../lib/themes";
import { registerKeyboardTarget } from "../../../../ui/hebrew-buttons/keyboard-target";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import { notice } from "../../../../ui/toasts/toasts";
import type { WysiwygHandle } from "../state";
import { DEFAULT_CONTROLLER_STATE, DEFAULT_ELEMENT, isElementType, isSameControl, keyLevel, type ControlName, type ControlsChange, type ControlsReport } from "../types";
import { EditorBackbone } from "./editor-backbone";
import { EditorComponent } from "./editor-component";
import styles from "./slate-editor.module.css";

/** Where the focus may go, and a press may be, without ending the editing. */
const KEEPS_EDITING = '[data-component="TextEditorControls"], [data-component^="Hebrew"]';

export interface SlateEditorProps {
  themeId: ThemeId;
  /** The element type of an empty value. */
  elementDefault: WysiwygElementType;
  /** The editor is in the page and has not rendered: the value set here is the one it shows. */
  onMount: (handle: WysiwygHandle) => void;
  /** Read once. Text that is only styled: all of it is selected, and this is said to who writes in it. */
  lockedNotice?: string | null | undefined;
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

const STYLE_KEYS = { H1: "h1", H2: "h2", P1: "p1", P2: "p2" } as const;

/** As `dir="auto"` decides it: by the first letter. */
const isRightToLeft = (element: Node | undefined): boolean =>
  element !== undefined && /^[\p{Script=Hebrew}\p{Script=Arabic}]/u.test(/\p{L}/u.exec(Node.string(element))?.[0] ?? "");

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
  const root = hostAttrs("SlateEditor", styles["host"], () => props.host);
  const backbone = new EditorBackbone();
  const lockedNotice = untrack(() => props.lockedNotice) ?? null;
  let isNoticeShown = false;
  const refuse = (): void => {
    if (lockedNotice === null || isNoticeShown) return;
    isNoticeShown = true;
    notice(lockedNotice);
  };
  if (lockedNotice !== null) backbone.lockLetters(refuse);
  // Not what an empty value set later is: this first one has no element type (wysiwyg-base.ts:86-87, before
  // elementDefault is assigned).
  let value: StoredValue = createWysiwygValue("");
  let component: EditorComponent | undefined;
  let blurSelection: BaseSelection | undefined;
  let host!: HTMLElement;
  let editorRoot!: HTMLElement;
  let isAlive = false;
  const setValue = (next: StoredValue): void => {
    value = next;
    showBoxColor();
  };
  const showBoxColor = (): void => {
    const { boxColor } = value;
    host.style.backgroundColor = typeof boxColor === "string" ? boxColor : "";
  };
  const pushToComponent = (): void => {
    const content = value["content"];
    if (isContent(content)) component?.setValue(content);
  };
  const editable = (): HTMLElement | null => host.querySelector<HTMLElement>("[contenteditable=true]");

  const getDefault = (key: ControlName, element: unknown): unknown => {
    const theme = themeConfig(props.themeId);
    const variant = theme.textEditor[STYLE_KEYS[isElementType(element) ? element : DEFAULT_ELEMENT]];
    switch (key) {
      case "color":
        return theme.colors[variant.fontColor];
      case "font":
        return theme.fontFamilies[variant.fontFamily];
      case "fontSize":
        return variant.fontSize;
      default:
        return DEFAULT_CONTROLLER_STATE[key];
    }
  };
  /** Whether `chosen` is what the theme gives all of the selected text, so that it needs no format of its own. */
  const isThemeDefault = (key: ControlName, chosen: unknown): boolean =>
    backbone.getSelectedLeaves().every((leaf) => isSameControl(key, chosen, getDefault(key, leaf.element)));

  const triggerValueChange = (): void => {
    const stored = JSON.stringify(value);
    dispatch(() => props.onChange(stored));
  };

  const triggerControlsChange = (): void => {
    const [first] = backbone.editor.children;
    const element = backbone.getSelectedElement() ?? (isRecord(first) && "children" in first ? first : undefined);
    const leaf = backbone.getSelectedLeaf() ?? element?.children[0];
    const read = (key: ControlName): unknown => {
      const level = keyLevel(key);
      const node: unknown = level === "element" ? element : level === "leaf" ? leaf : value;
      const own: unknown = isRecord(node) ? node[key] : undefined;
      return own || (getDefault(key, leaf?.element) ?? null);
    };
    const report: ControlsReport = {
      font: read("font"),
      element: read("element"),
      weight: read("weight"),
      align: element?.align ?? (isRightToLeft(element) ? "Right" : "Left"),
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

  const isCaret = (): boolean => backbone.editor.selection === null || Range.isCollapsed(backbone.editor.selection);

  const reFocus = (): void => {
    if (!blurSelection) return;
    const element = editable();
    // Slate is gone after a render error: the control then changes nothing, not even the box colour.
    if (element === null) throw new TypeError("Cannot read properties of null (reading 'focus')");
    element.focus();
    Transforms.select(backbone.editor, blurSelection);
    // The browser put the caret at the start, and Slate moves it only when it draws, which a box colour does not make it do.
    const range = ReactEditor.toDOMRange(backbone.editor, blurSelection);
    window.getSelection()?.setBaseAndExtent(range.startContainer, range.startOffset, range.endContainer, range.endOffset);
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
      // At a caret, a format waits for letters that are never typed.
      if (lockedNotice !== null && isCaret()) backbone.selectAll();
      if (keyLevel(key) === "root") {
        setValue({ ...value, [key]: chosen });
        triggerValueChange();
        triggerControlsChange();
      } else if (key === "element") {
        backbone.setTextStyle(chosen);
      } else {
        // Left is stored as well: without it a paragraph starts where its first letter does.
        backbone.setValue(key, key !== "align" && isThemeDefault(key, chosen) ? undefined : chosen);
      }
    },
  };

  // Before the browser puts the letters in the page by itself.
  const refuseInput = (event: Event): void => {
    event.preventDefault();
    event.stopPropagation();
    refuse();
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
      if (lockedNotice !== null) backbone.selectAll();
      triggerControlsChange();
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

  routedEffect(() => props.themeId, setThemeVars, { defer: true });

  // Once the focus is in the toolbar, a press elsewhere is no blur of the text.
  onWindowCapture("mousedown", ({ target }) => {
    if (!isAlive || host.contains(document.activeElement)) return;
    if (target instanceof Element && (host.contains(target) || target.closest(KEEPS_EDITING) !== null)) return;
    dispatch(() => props.onBlur());
  });

  function setTextAtSelection(text: string): void {
    if (lockedNotice !== null) return refuse();
    if (!backbone.editor.selection) return;
    if (text === "\n") backbone.editor.insertBreak();
    else backbone.editor.insertText(text);
  }

  function triggerBackspace(): void {
    if (lockedNotice !== null) return refuse();
    const { selection } = backbone.editor;
    if (!selection) return;
    if (Point.equals(selection.anchor, selection.focus)) backbone.editor.deleteBackward("character");
    else Transforms.delete(backbone.editor, { at: selection });
  }

  return (
    <span
      {...root}
      ref={(element) => {
        host = element;
        if (lockedNotice !== null) onCapture("beforeinput", refuseInput, { passive: false })(element);
      }}
      data-testid="text.editor">
      <div ref={(element) => { editorRoot = element; }} />
    </span>
  );
}

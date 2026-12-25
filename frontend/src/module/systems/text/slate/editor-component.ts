// The React side of the text editor: Slate with this editor's paragraphs, runs and shortcuts.
//
// Owns: elements/src/core/wysiwyg/slate-wysiwyg-react/{EditorComponent,Element,Leaf}.ts.
// Consumers: ./slate-editor.tsx, the only place that mounts it. React elements are made with createElement, because JSX
// here is Solid's.
// Cases: slate-editor.test.tsx.
import { Component, createElement, type FocusEvent, type KeyboardEvent, type ReactElement } from "react";
import type { Descendant } from "slate";
import { Editable, Slate, type RenderElementProps, type RenderLeafProps } from "slate-react";
import { paragraphStyles, runStyles } from "../text-styles";
import type { EditorBackbone } from "./editor-backbone";

// Legacy behavior: elements/src/core/wysiwyg/slate-wysiwyg-react/Element.ts:8 (PB-Q-text-09): all props go on the <p>, not their `attributes`, so it has
// attributes="[object Object]" and element="[object Object]", and neither Slate's ref nor data-slate-node.
function renderElement(props: RenderElementProps): ReactElement {
  return createElement("p", { style: paragraphStyles(props.element), dir: "auto", ...props });
}

function renderLeaf(props: RenderLeafProps): ReactElement {
  return createElement("span", { type: props.leaf.element, style: runStyles(props.leaf), ...props.attributes, children: props.children });
}

export interface EditorComponentProps {
  backbone: EditorBackbone;
  value: Descendant[];
  onChange: (value: Descendant[]) => void;
  onBlur: (event: FocusEvent) => void;
}

export class EditorComponent extends Component<EditorComponentProps, { value: Descendant[] }> {
  override state = { value: this.props.value };

  private readonly onChange = (value: Descendant[]): void => {
    this.setState({ value });
    this.props.onChange(value);
  };

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (!event.ctrlKey) return;
    const act = this.props.backbone.keyMaps.get(event.key);
    if (act === undefined) return;
    event.preventDefault();
    act();
  };

  // Legacy behavior: elements/src/core/wysiwyg/slate-wysiwyg-react/EditorComponent.ts:42-49 (PB-Q-text-14): Slate reads initialValue at its first render only, so
  // a value set later does not show.
  setValue(value: Descendant[]): void {
    this.setState({ value });
  }

  override render(): ReactElement {
    return createElement(Slate, {
      editor: this.props.backbone.editor,
      initialValue: this.state.value,
      onChange: this.onChange,
      children: createElement(Editable, { key: "Editable", renderElement, renderLeaf, onBlur: this.props.onBlur, onKeyDown: this.onKeyDown }),
    });
  }
}

// A saved rich text, shown and not editable: one <p> per paragraph, one <span> per text run.
//
// Owns: elements/src/core/wysiwyg/wysiwyg-output-renderer.ts with the rules of ./styles.ts for it.
// Consumers: systems/stickers/text (text.tsx shows and measures with it, text-raw.tsx for players and previews),
// find-answer (textValue through the handle).
// No React here: every player bundle has this file.
// Legacy behavior: elements/src/core/wysiwyg/wysiwyg-output-renderer.ts:118 (PB-Q-text-34): an empty run is a <br>, so a
// text without letters keeps the height of a line.
// Legacy behavior: elements/src/core/wysiwyg/wysiwyg-output-renderer.ts:118 (PB-Q-text-36): a run without an element
// type has no `type` attribute and none of the theme's text styles.
// Cases: wysiwyg-output-renderer.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, untrack } from "solid-js";
import { emptyRendererValue, wysiwygRendererText, type ThemeId } from "../../../contract/index";
import { createMutable } from "../../../lib/mutable";
import { emitted, routedEffect, routedMemo } from "../../../lib/routed";
import { wysiwygThemeVars } from "../../../lib/themes";
import { hostAttrs, type HostProps } from "../../../ui/host";
import { paragraphStyles, runStyles, type RunStyles } from "./text-styles";
import styles from "./wysiwyg-output-renderer.module.css";

export interface WysiwygOutputRendererHandle {
  readonly element: HTMLElement;
  /** The letters alone, paragraphs joined with nothing. Throws on a value it cannot walk. */
  getTextValue(): string;
  /** Replaces the text, until `valueAsString` is set again. */
  setTextValue(text: string): void;
}

export interface WysiwygOutputRendererProps {
  /** The stored string. "" shows nothing. */
  valueAsString: string;
  themeId: ThemeId;
  /** Called once the element is there, before it is in the page. */
  handle?: ((api: WysiwygOutputRendererHandle) => void) | undefined;
  /** The style is an object: the theme's variables and the box colour join it. */
  host?: (Omit<HostProps, "style"> & { readonly style?: JSX.CSSProperties | undefined }) | undefined;
}

interface Run {
  readonly type: string | undefined;
  /** null: a run without a text, which shows nothing, not even the <br> of an empty one. */
  readonly text: string | null;
  readonly style: JSX.CSSProperties;
}
interface Paragraph {
  readonly style: JSX.CSSProperties;
  readonly runs: readonly Run[];
}
interface Rendered {
  readonly boxColor: string | undefined;
  readonly paragraphs: readonly Paragraph[];
}

const parse = (stored: string): unknown => (stored === "" ? emptyRendererValue() : JSON.parse(stored));

function field(value: unknown, key: string): unknown {
  // Reading a property of null or undefined throws, as it did in the element's render.
  if (value === null || value === undefined) throw new TypeError(`Cannot read properties of ${String(value)} (reading '${key}')`);
  return typeof value === "object" ? Reflect.get(value, key) : undefined;
}
function list(value: unknown, name: string): readonly unknown[] {
  if (!Array.isArray(value)) throw new TypeError(`${name} is not an array`);
  return value;
}

function runCss(style: RunStyles): JSX.CSSProperties {
  const css: JSX.CSSProperties = {};
  if (style.textDecoration !== undefined) css["text-decoration"] = style.textDecoration;
  if (style.fontStyle !== undefined) css["font-style"] = style.fontStyle;
  if (style.fontSize !== undefined) css["font-size"] = style.fontSize;
  if (style.color !== undefined) css.color = style.color;
  if (style.backgroundColor !== undefined) css["background-color"] = style.backgroundColor;
  if (style.fontFamily !== undefined) css["font-family"] = style.fontFamily;
  if (style.fontWeight !== undefined) css["font-weight"] = style.fontWeight;
  return css;
}

/** Text the way a lit template wrote it: nothing for null and undefined. */
const shown = (text: unknown): string | null => (text === null || text === undefined ? null : String(text));

function toRendered(value: unknown): Rendered {
  const boxColor = field(value, "boxColor");
  return {
    boxColor: typeof boxColor === "string" && boxColor !== "" ? boxColor : undefined,
    paragraphs: list(field(value, "content"), "content").map((element) => {
      const { textAlign } = paragraphStyles(element ?? {});
      return {
        style: textAlign === undefined ? {} : { "text-align": textAlign },
        runs: list(field(element, "children"), "children").map((leaf) => {
          const type = field(leaf, "element");
          return { type: type === undefined ? undefined : String(type), text: shown(field(leaf, "text")), style: runCss(runStyles(leaf ?? {})) };
        }),
      };
    }),
  };
}

// Legacy behavior: elements/src/core/wysiwyg/wysiwyg-output-renderer.ts:83-104 (PB-Q-text-15): the LAST run with letters stays, with its
// marks and its paragraph's alignment, and everything else goes. Without a run that has letters nothing changes, so
// after "" no later text shows (find-answer passes " ").
function withText(value: unknown, text: string): unknown {
  let kept: object | undefined;
  for (const element of list(field(value, "content"), "content")) {
    for (const leaf of list(field(element, "children"), "children")) {
      if (field(leaf, "text")) kept = { ...(element ?? {}), children: [{ ...(leaf ?? {}), text }] };
    }
  }
  return kept === undefined ? value : { ...(value ?? {}), content: [kept] };
}

export function WysiwygOutputRenderer(props: WysiwygOutputRendererProps): JSX.Element {
  const root = hostAttrs("WysiwygOutputRenderer", styles["host"], () => props.host);
  // The text a caller wrote over the stored one; the next stored one drops it.
  const override = createMutable<{ readonly value: unknown } | null>(null);
  const stored = routedMemo(() => ({ value: parse(props.valueAsString) }));
  routedEffect(() => stored(), () => override.set(null), { defer: true });
  /** The value for the handle: a text written a moment ago is already in it. */
  const now = (): unknown => (override.get() ?? untrack(() => emitted(stored)) ?? { value: emptyRendererValue() }).value;
  const current = routedMemo(() => (override.signal() ?? stored()).value);
  const rendered = routedMemo(() => toRendered(current()));
  const hostStyle = (): JSX.CSSProperties => ({
    ...props.host?.style,
    ...Object.fromEntries(wysiwygThemeVars(props.themeId)),
    ...boxStyle(emitted(rendered)?.boxColor),
  });

  return (
    <span
      {...root}
      ref={(element) => {
        untrack(() => props.handle)?.({
          element,
          getTextValue: () => wysiwygRendererText(JSON.stringify(now())),
          setTextValue: (text) => override.set({ value: withText(now(), text) }),
        });
      }}
      data-text-renderer=""
      style={hostStyle()}
    >
      <For each={emitted(rendered)?.paragraphs}>
        {(paragraph) => (
          <p class={styles["paragraph"]} style={paragraph.style} dir="auto">
            <For each={paragraph.runs}>{(run) => <RunView run={run} />}</For>
          </p>
        )}
      </For>
    </span>
  );
}

function boxStyle(color: string | undefined): JSX.CSSProperties {
  return color === undefined ? {} : { "background-color": color };
}

function RunView(props: { run: Run }): JSX.Element {
  const span: JSX.HTMLAttributes<HTMLSpanElement> = {};
  if (props.run.type !== undefined) Reflect.set(span, "type", props.run.type);
  return (
    <span class={styles["run"]} style={props.run.style} {...span}>
      {props.run.text === "" ? <br /> : props.run.text}
    </span>
  );
}

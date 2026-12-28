// The Content step's sidebar: Letters / Numbers / Shapes / Upload with the grid, the item's sound and the stroke tool; or, while the
// letters of a shared alphabet are drawn, that alphabet's stroke tool.
//
// Owns: entry/module/tracing/edit/src/base/sidebar/content.rs, and tracing-sidebar of elements/src/module/tracing/edit/controls.ts.
// Consumers: sidebar.tsx. Cases: sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import { onCapture } from "../../../../../../lib/listen";
import { emitted, routedMemo } from "../../../../../../lib/routed";
import { readyCount } from "../../../../../../lib/tracing-alphabet";
import { ButtonRect, type ButtonRectColor, type ButtonRectKind } from "../../../../../../ui/button-rect/button-rect";
import type { SidebarState } from "../../../../../groups/design/edit/kind/base/sidebar/state";
import { AudioInput } from "../../../../../systems/audio-input/audio-input";
import { createAudioInput } from "../../../../../systems/audio-input/state";
import { ImageSearch } from "../../../../../systems/image-search/image-search";
import { createImageSearch } from "../../../../../systems/image-search/state";
import type { ItemSource } from "../../../body";
import { nounForSource } from "../../../common/items";
import {
  STR_ADD_ANOTHER_SHAPE,
  STR_ADD_LANGUAGE,
  STR_ALPHABET,
  STR_ALPHABET_FAILED,
  STR_CASE_LABEL,
  STR_CASE_LOWER,
  STR_CASE_UPPER,
  STR_DONE_EDITING,
  STR_DRAW_ALPHABET_STROKES,
  STR_ENGLISH,
  STR_HEBREW_CURSIVE,
  STR_HEBREW_PRINT,
  STR_LETTER_SOUND,
  STR_LETTERS_READY,
  STR_MANAGE_LANGUAGES,
  STR_NEXT,
  STR_NUMBER_SOUND,
  STR_OF,
  STR_PICTURE,
  STR_PREVIOUS,
  STR_REMOVE_SHAPE,
  STR_SHAPE_SOUND,
  STR_SHARED_ALPHABET,
  STR_TAB_LETTERS,
  STR_TAB_NUMBERS,
  STR_TAB_SHAPES,
  STR_TAB_UPLOAD,
  STR_TRY_AGAIN,
} from "../../strings";
import { addUploadItem, caseOf, isSourceRtl, removeCurrentUploadItem, selectGlyph, selectTab, setCase, setItemAudio, setItemPicture, sourceGlyphs, sourceHasCase } from "../actions";
import { closeAlphabetEditor, editCurrentAlphabet, loadAlphabet, selectAlphabet, stepAlphabetGlyph } from "../alphabets";
import { sharedId, type AlphabetEditor, type Base, type ContentTab } from "../state";
import { clearStrokes, deleteStroke, moveStroke, selectStroke, setEditingStrokes, setLaneWidth, setToolMode } from "../strokes";
import styles from "./content.module.css";
import { TracingLetterGrid, type GridGlyph } from "./tracing-letter-grid";
import { TracingSegmented, type SegmentedOption } from "./tracing-segmented";
import { TracingSelect } from "./tracing-select";
import { TracingSidebarSection } from "./tracing-sidebar-section";
import { TracingStrokeTool } from "./tracing-stroke-tool";

interface PartProps {
  /** Read once. */
  readonly base: Base;
}

export function ContentStep(props: { readonly sidebar: SidebarState<Base> }): JSX.Element {
  const { base } = untrack(() => props.sidebar);
  return (
    <span class={styles["column"]}>
      <Show when={base.alphabetEditor.signal()} keyed fallback={<TabsAndBody base={base} />}>
        {(editor) => <AlphabetPanel base={base} editor={editor} />}
      </Show>
    </span>
  );
}

const TABS: readonly SegmentedOption<ContentTab>[] = [
  { value: "letters", label: STR_TAB_LETTERS },
  { value: "numbers", label: STR_TAB_NUMBERS },
  { value: "shapes", label: STR_TAB_SHAPES },
  { value: "upload", label: STR_TAB_UPLOAD },
];

function TabsAndBody(props: PartProps): JSX.Element {
  const base = untrack(() => props.base);
  // A new object each time, for a new body each time that the tab is set.
  const body = routedMemo(() => ({ tab: base.tab.signal(), editing: base.editingStrokes.signal() }));
  return (
    <TracingSidebarSection>
      <TracingSegmented role="tablist" options={TABS} value={base.tab.signal()} onSelect={(tab) => selectTab(base, tab)} />
      <Show when={emitted(body)} keyed>
        {({ tab, editing }) => {
          if (tab === "upload") return <UploadBody base={base} />;
          if (editing) return <StrokeToolPanel base={base} withDone />;
          return (
            <TracingSidebarSection>
              {tab === "letters" ? <AlphabetControls base={base} /> : null}
              <Grid base={base} />
              <ItemSound base={base} />
            </TracingSidebarSection>
          );
        }}
      </Show>
    </TracingSidebarSection>
  );
}

function alphabetValue(source: ItemSource): string {
  if (source === "Upload") return "english";
  if ("SharedAlphabet" in source) return source.SharedAlphabet.id;
  if (source.BuiltIn.set === "HebrewPrint") return "hebrew_print";
  return source.BuiltIn.set === "HebrewCursive" ? "hebrew_cursive" : "english";
}

/** The shared alphabets; the one that is chosen too when it is not in the list, such as a hidden one. */
function sharedOptions(base: Base): { readonly value: string; readonly label: string }[] {
  const options = base.alphabets.signal().map(({ id, name }) => ({ value: id, label: name }));
  const chosen = sharedId(base.source.signal());
  if (chosen === undefined || options.some(({ value }) => value === chosen)) return options;
  return [...options, { value: chosen, label: base.alphabet.signal()?.name ?? STR_SHARED_ALPHABET }];
}

const CASES: readonly SegmentedOption<"upper" | "lower">[] = [
  { value: "upper", label: STR_CASE_UPPER },
  { value: "lower", label: STR_CASE_LOWER },
];

function AlphabetControls(props: PartProps): JSX.Element {
  const base = untrack(() => props.base);
  // Each is a new object each time, for a new control each time.
  const letterCase = routedMemo(() => {
    base.alphabet.signal();
    return { has: sourceHasCase(base), value: caseOf(base.source.signal()) };
  });
  const drawing = routedMemo(() => {
    const id = sharedId(base.source.signal());
    return { canEdit: base.alphabets.signal().some((alphabet) => alphabet.id === id && alphabet.can_edit) };
  });
  return (
    <>
      <TracingSelect
        label={STR_ALPHABET}
        value={alphabetValue(base.source.signal())}
        options={[
          { value: "english", label: STR_ENGLISH },
          { value: "hebrew_print", label: STR_HEBREW_PRINT },
          { value: "hebrew_cursive", label: STR_HEBREW_CURSIVE },
          ...sharedOptions(base),
          { value: "add", label: STR_ADD_LANGUAGE },
          ...(base.isAdmin ? [{ value: "manage", label: STR_MANAGE_LANGUAGES }] : []),
        ]}
        onSelect={(value) => selectAlphabet(base, value)}
      />
      <Show when={emitted(letterCase)} keyed>
        {({ has, value }) =>
          has ? (
            <TracingSegmented
              role="radiogroup"
              label={STR_CASE_LABEL}
              options={CASES}
              value={value === "Lower" ? "lower" : "upper"}
              onSelect={(picked) => setCase(base, picked === "lower" ? "Lower" : "Upper")}
            />
          ) : null
        }
      </Show>
      <Show when={emitted(drawing)} keyed>
        {({ canEdit }) => (canEdit ? <ActionButton kind="outline" label={STR_DRAW_ALPHABET_STROKES} onClick={() => editCurrentAlphabet(base)} /> : null)}
      </Show>
    </>
  );
}

function gridGlyphs(base: Base): GridGlyph[] {
  base.alphabet.signal();
  const source = base.source.signal();
  const items = base.items.signal();
  const isShapes = typeof source === "object" && "BuiltIn" in source && source.BuiltIn.set === "Shapes";
  const labels = new Set(items.map(({ label }) => label));
  const current = items[base.current.signal()]?.label;
  return sourceGlyphs(base).map(({ label, strokes, ready }) => {
    const other = labels.has(label) ? "selected" : null;
    return { label, state: label === current ? "current" : other, disabled: !ready, icon: isShapes ? strokes.map(({ path }) => path) : null };
  });
}

function Grid(props: PartProps): JSX.Element {
  const base = untrack(() => props.base);
  const rtl = routedMemo(() => {
    base.source.signal();
    return isSourceRtl(base);
  });
  return (
    <Show
      when={base.alphabetFailed.signal()}
      fallback={<TracingLetterGrid glyphs={gridGlyphs(base)} rtl={emitted(rtl) ?? false} onSelect={(label) => selectGlyph(base, label)} />}
    >
      <div role="alert">{STR_ALPHABET_FAILED}</div>
      <ActionButton
        kind="outline"
        label={STR_TRY_AGAIN}
        onClick={() => {
          const id = sharedId(base.source.get());
          if (id !== undefined) void loadAlphabet(base, id);
        }}
      />
    </Show>
  );
}

/** The sound of the current item, with an input of its own for each item. */
function ItemSound(props: PartProps): JSX.Element {
  const base = untrack(() => props.base);
  const item = () => base.items.signal()[base.current.signal()];
  const current = routedMemo(
    () => {
      const shown = item();
      return shown === undefined ? null : { id: shown.id, label: shown.label };
    },
    { equals: (a, b) => a?.id === b?.id && a?.label === b?.label },
  );
  return (
    <div>
      <Show when={emitted(current)} keyed>
        {({ label }) => (
          <TracingSidebarSection heading={soundHeading(base.source.get(), label)}>
            <AudioInput state={createAudioInput({ extAudio: () => item()?.audio, onAdd: (audio) => setItemAudio(base, audio), onDelete: () => setItemAudio(base, null) })} />
          </TracingSidebarSection>
        )}
      </Show>
    </div>
  );
}

function soundHeading(source: ItemSource, label: string): string {
  switch (nounForSource(source)) {
    case "Letter":
      return `${STR_LETTER_SOUND} (${label})`;
    case "Number":
      return `${STR_NUMBER_SOUND} (${label})`;
    case "Shape":
      return STR_SHAPE_SOUND;
  }
}

function UploadBody(props: PartProps): JSX.Element {
  const base = untrack(() => props.base);
  const search = createImageSearch(
    { kind: "Sticker" },
    {
      onSelect: (image) => {
        if (image !== null) setItemPicture(base, image);
      },
    },
  );
  // The same stroke tool while the shapes change, or a drag of its slider would end at the first step.
  const filled = routedMemo(() => ({ has: base.items.signal().length > 0 }), { equals: (a, b) => a?.has === b?.has });
  return (
    <TracingSidebarSection>
      <TracingSidebarSection heading={STR_PICTURE}>
        <ImageSearch state={search} />
      </TracingSidebarSection>
      <Show when={emitted(filled)} keyed>
        {({ has }) => (has ? <StrokeToolPanel base={base} /> : null)}
      </Show>
      <div class={styles["actions"]}>
        <ActionButton kind="outline" label={STR_ADD_ANOTHER_SHAPE} onClick={() => addUploadItem(base)} />
        <Show when={emitted(filled)} keyed>
          {({ has }) => (has ? <ActionButton kind="text" color="red" label={STR_REMOVE_SHAPE} onClick={() => removeCurrentUploadItem(base)} /> : null)}
        </Show>
      </div>
      <ItemSound base={base} />
    </TracingSidebarSection>
  );
}

/** `withDone` adds the button that closes "Edit stroke order". */
function StrokeToolPanel(props: PartProps & { readonly withDone?: boolean }): JSX.Element {
  const { base, withDone } = untrack(() => ({ ...props }));
  const board = base.board.signal;
  return (
    <TracingStrokeTool
      tool={base.strokeTool.mode.signal()}
      count={board().strokes.length}
      selected={board().highlight}
      laneWidth={board().laneWidth}
      onTool={(mode) => setToolMode(base, mode)}
      onClear={() => clearStrokes(base)}
      onSelect={(index) => selectStroke(base, index)}
      onDelete={(index) => deleteStroke(base, index)}
      onMove={(from, to) => moveStroke(base, from, to)}
      onLaneWidth={(laneWidth, isCommit) => setLaneWidth(base, laneWidth, isCommit)}
    >
      {withDone === true ? <ActionButton kind="filled" label={STR_DONE_EDITING} onClick={() => setEditingStrokes(base, false)} /> : null}
    </TracingStrokeTool>
  );
}

function AlphabetPanel(props: PartProps & { readonly editor: AlphabetEditor }): JSX.Element {
  const { base, editor } = untrack(() => ({ ...props }));
  const title = (): string => {
    const { name, glyphs } = editor.alphabet.signal();
    const index = editor.index.signal();
    return `${name} — ${glyphs[index]?.label ?? ""} (${index + 1} ${STR_OF} ${glyphs.length})`;
  };
  // A new object each time, for a new alert each time.
  const error = routedMemo(() => ({ text: editor.error.signal() }));
  return (
    <TracingSidebarSection>
      <h2>{title()}</h2>
      <div role="status">{`${readyCount(editor.alphabet.signal())} ${STR_OF} ${editor.alphabet.signal().glyphs.length} ${STR_LETTERS_READY}`}</div>
      <Show when={emitted(error)} keyed>
        {({ text }) => (text === null ? null : <div role="alert">{text}</div>)}
      </Show>
      <StrokeToolPanel base={base} />
      <div class={styles["actions"]}>
        <ActionButton kind="outline" label={STR_PREVIOUS} onClick={() => stepAlphabetGlyph(base, -1)} />
        <ActionButton kind="outline" label={STR_NEXT} onClick={() => stepAlphabetGlyph(base, 1)} />
        <ActionButton kind="filled" label={STR_DONE_EDITING} onClick={() => closeAlphabetEditor(base)} />
      </div>
    </TracingSidebarSection>
  );
}

function ActionButton(props: { readonly kind: ButtonRectKind; readonly color?: ButtonRectColor; readonly label: string; readonly onClick: () => void }): JSX.Element {
  return (
    <ButtonRect kind={props.kind} color={props.color ?? "blue"} host={{ ref: onCapture("click", () => props.onClick()) }}>
      {props.label}
    </ButtonRect>
  );
}

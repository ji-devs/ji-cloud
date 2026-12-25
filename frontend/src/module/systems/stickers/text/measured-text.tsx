// The invisible copy of a text that its size comes from: the text decides the transform's size, not the other way round.
//
// Owns: mixin_measured_text of components/src/stickers/text/dom.rs:294-319.
// Consumers: ./text.tsx, ./text-raw.tsx. Cases: text.test.tsx, text-raw.test.tsx.
import type { JSX } from "@solidjs/web";
import type { ThemeId } from "../../../../contract/index";
import { createMutable } from "../../../../lib/mutable";
import { routedEffect, routedOnSettled } from "../../../../lib/routed";
import { getSizeRem, resizeInfo, type Pair } from "../../../../lib/stage";
import { WysiwygOutputRenderer, type WysiwygOutputRendererHandle } from "../../text/wysiwyg-output-renderer";

export interface MeasuredTextProps {
  valueAsString: string;
  themeId: ThemeId;
  /** In design px; null while the text has no area (before the first layout, or in a hidden page). */
  onSize: (size: Pair | null) => void;
  handle?: ((api: WysiwygOutputRendererHandle) => void) | undefined;
}

const HIDDEN: JSX.CSSProperties = { position: "fixed", left: "-100%", visibility: "hidden", "pointer-events": "none" };

export function MeasuredText(props: MeasuredTextProps): JSX.Element {
  // DomRectSignal: the rectangle at creation (nothing yet), then at each report of a ResizeObserver.
  const measured = createMutable<Pair>([0, 0]);
  let element: HTMLElement | undefined;
  routedOnSettled(() => {
    if (element === undefined) return undefined;
    const target = element;
    const observer = new ResizeObserver(() => {
      const { width, height } = target.getBoundingClientRect();
      measured.set([width, height]);
    });
    observer.observe(target);
    return () => observer.disconnect();
  });
  // A new stage scale converts the last rectangle at once; the observer reports the new one after the layout.
  routedEffect(
    () => getSizeRem(resizeInfo(), ...measured.signal()),
    ([width, height]) => props.onSize(width > 0 && height > 0 ? [width, height] : null),
  );
  return (
    <WysiwygOutputRenderer
      valueAsString={props.valueAsString}
      themeId={props.themeId}
      handle={(api) => {
        element = api.element;
        props.handle?.(api);
      }}
      host={{ "data-testid": "board.textMeasurer", style: HIDDEN }}
    />
  );
}

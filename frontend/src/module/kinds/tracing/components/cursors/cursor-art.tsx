// The drawings of the tracing cursors, in a 96 × 96 box. `currentColor` is the color of the pencil.
//
// Owns: elements/src/module/tracing/cursors/*.svg. The point each draws with is in cursors.ts.
// Consumers: the board, the cursor picker, the score card; inside their <svg>. Cases: ../tracing-board.test.tsx.
import type { JSX } from "@solidjs/web";
import { Match, Switch } from "solid-js";
import type { CursorKind } from "./cursors";

export function CursorArt(props: { readonly kind: CursorKind }): JSX.Element {
  return (
    <Switch>
      <Match when={props.kind === "pencil"}>
        <g stroke="#192150" stroke-width="3" stroke-linejoin="round">
          <path d="M62 10 L86 34 L40 80 L16 56 Z" fill="currentColor" />
          <path d="M62 10 L70 2 L94 26 L86 34 Z" fill="#f49ac1" />
          <path d="M16 56 L40 80 L14 89 L7 82 Z" fill="#f5d6a8" />
          <path d="M10 78 L18 86 L6 90 Z" fill="#192150" />
        </g>
      </Match>
      <Match when={props.kind === "wand"}>
        <g stroke="#192150" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
          <path d="M36 36 L88 88" stroke-width="12" stroke="#192150" />
          <path d="M36 36 L88 88" stroke-width="6" stroke="#7c3aed" />
          <path d="M24 4 L30 17 L44 18 L33 27 L37 41 L24 33 L11 41 L15 27 L4 18 L18 17 Z" fill="#f5c518" />
        </g>
      </Match>
      <Match when={props.kind === "snake"}>
        <g stroke="#192150" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
          <path d="M90 80 C90 60 60 70 58 54 C56 40 80 44 78 28" fill="none" stroke-width="16" />
          <path d="M90 80 C90 60 60 70 58 54 C56 40 80 44 78 28" fill="none" stroke-width="10" stroke="#1f9d55" />
          <path d="M16 60 L4 56 M16 60 L4 64" stroke="#e2511c" />
          <ellipse cx="32" cy="58" rx="18" ry="13" fill="#1f9d55" />
          <circle cx="30" cy="52" r="3" fill="#192150" stroke="none" />
        </g>
      </Match>
      <Match when={props.kind === "elephant"}>
        <g stroke="#192150" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
          <path d="M40 56 C34 70 22 76 12 80 C8 82 6 86 8 88" fill="none" stroke-width="14" />
          <path d="M40 56 C34 70 22 76 12 80 C8 82 6 86 8 88" fill="none" stroke-width="8" stroke="#a7b4c8" />
          <ellipse cx="62" cy="40" rx="30" ry="28" fill="#a7b4c8" />
          <path d="M70 22 C92 12 96 50 76 56 C70 48 68 34 70 22 Z" fill="#c7d1df" />
          <circle cx="50" cy="36" r="3.5" fill="#192150" stroke="none" />
        </g>
      </Match>
      <Match when={props.kind === "snail"}>
        <g stroke="#192150" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
          <path d="M6 82 C6 74 14 72 22 72 L84 72 C90 72 92 82 84 84 L12 86 C8 86 6 85 6 82 Z" fill="#f5ba2b" />
          <path d="M18 72 L12 50 M24 72 L24 48" fill="none" />
          <circle cx="12" cy="48" r="3" fill="#192150" stroke="none" />
          <circle cx="24" cy="46" r="3" fill="#192150" stroke="none" />
          <circle cx="58" cy="48" r="26" fill="#db2777" />
          <path d="M58 34 a14 14 0 1 1 -14 14 a8 8 0 1 1 8 -8" fill="none" />
        </g>
      </Match>
      <Match when={props.kind === "paintbrush"}>
        <g stroke="#192150" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
          <path d="M52 44 L88 8 L94 14 L58 50 Z" fill="#8a4b2a" />
          <path d="M44 40 L56 52 L48 60 L36 48 Z" fill="#c7d1df" />
          <path d="M36 48 L48 60 C40 74 24 86 6 90 C10 72 22 56 36 48 Z" fill="currentColor" />
        </g>
      </Match>
    </Switch>
  );
}

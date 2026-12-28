// The drawings of the starter words, on 64 × 64.
//
// Consumers: ./word-bank.ts, ./balloon-bank.ts, ./word-picture.tsx. Cases: none of its own.
import type { JSX } from "@solidjs/web";
import { For, untrack } from "solid-js";

interface Shape {
  readonly d: string;
  readonly fill: string;
  readonly stroke: string;
  readonly width: number;
}

const shape = (d: string, fill: string, stroke = "none", width = 0): Shape => ({ d, fill, stroke, width });

const PICTURES = {
  fish: [
    shape("M8 32 C18 16 40 16 48 32 C40 48 18 48 8 32 Z", "#2ec4b6", "#0e7c72", 3),
    shape("M48 32 L60 22 L60 42 Z", "#2ec4b6", "#0e7c72", 3),
    shape("M17 29 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0Z", "#0e7c72"),
  ],
  hand: [
    shape("M20 58 C14 50 12 40 14 32 L18 32 L20 40 L20 14 C20 10 26 10 26 14 L26 30 L28 30 L28 9 C28 5 34 5 34 9 L34 30 L36 30 L36 12 C36 8 42 8 42 12 L42 32 L44 32 L44 20 C44 16 50 16 50 20 L50 40 C50 50 46 58 40 58 Z", "#ffd2b0", "#b86b3a", 3),
  ],
  wave: [
    shape("M26 42 C22 26 34 14 46 18 C38 22 36 30 40 38 Z", "#9fd8ff", "#3a86ff", 3),
    shape("M4 42 C12 30 20 30 26 42 C32 54 40 54 46 42 C52 30 58 30 62 36", "none", "#3a86ff", 5),
    shape("M4 54 C12 46 20 46 26 54 C32 62 40 62 46 54 C52 46 58 46 62 50", "none", "#00b4d8", 4),
  ],
  girl: [
    shape("M6 38 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0Z", "#7a4a1e"),
    shape("M46 38 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0Z", "#7a4a1e"),
    shape("M15 34 a17 17 0 1 0 34 0 a17 17 0 1 0 -34 0Z", "#ffd2b0", "#b86b3a", 3),
    shape("M15 32 C15 14 49 14 49 32 C44 24 38 22 32 22 C26 22 20 24 15 32 Z", "#7a4a1e"),
    shape("M23.5 34 a2.5 2.5 0 1 0 5 0 a2.5 2.5 0 1 0 -5 0Z", "#3b1e7a"),
    shape("M35.5 34 a2.5 2.5 0 1 0 5 0 a2.5 2.5 0 1 0 -5 0Z", "#3b1e7a"),
    shape("M26 42 C30 46 34 46 38 42", "none", "#c2185b", 3),
  ],
  heart: [
    shape("M32 56 C10 40 4 28 12 18 C20 9 30 14 32 22 C34 14 44 9 52 18 C60 28 54 40 32 56 Z", "#ff4d6d", "#b3133f", 3),
  ],
  bear: [
    shape("M8 18 a8 8 0 1 0 16 0 a8 8 0 1 0 -16 0Z", "#a0663a", "#6b3e1e", 3),
    shape("M40 18 a8 8 0 1 0 16 0 a8 8 0 1 0 -16 0Z", "#a0663a", "#6b3e1e", 3),
    shape("M10 36 a22 22 0 1 0 44 0 a22 22 0 1 0 -44 0Z", "#b87a4b", "#6b3e1e", 3),
    shape("M22 45 a10 8 0 1 0 20 0 a10 8 0 1 0 -20 0Z", "#f2d2b4"),
    shape("M22 32 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0Z", "#2b1458"),
    shape("M36 32 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0Z", "#2b1458"),
    shape("M28.5 42 a3.5 3.5 0 1 0 7 0 a3.5 3.5 0 1 0 -7 0Z", "#2b1458"),
  ],
  pen: [
    shape("M14 50 L44 12 L52 20 L22 58 Z", "#3a86ff", "#1f4e9c", 3),
    shape("M14 50 L22 58 L10 62 Z", "#ffd2b0", "#1f4e9c", 3),
  ],
  six: [
    shape("M14 10 h36 a4 4 0 0 1 4 4 v36 a4 4 0 0 1 -4 4 h-36 a4 4 0 0 1 -4 -4 v-36 a4 4 0 0 1 4 -4Z", "#ffffff", "#3b1e7a", 4),
    shape("M18 22 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0Z", "#c2185b"),
    shape("M18 32 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0Z", "#c2185b"),
    shape("M18 42 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0Z", "#c2185b"),
    shape("M38 22 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0Z", "#c2185b"),
    shape("M38 32 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0Z", "#c2185b"),
    shape("M38 42 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0Z", "#c2185b"),
  ],
  camel: [
    shape("M6 40 C8 34 14 34 16 38 L20 26 C24 18 30 18 32 26 C34 18 40 18 44 26 L48 36 L54 30 C56 26 60 28 60 32 L56 40 C54 44 50 44 48 42 L44 44 L44 58 L40 58 L40 46 L22 46 L22 58 L18 58 L18 44 C12 46 6 46 6 40 Z", "#e0b070", "#8a5a20", 3),
    shape("M54.2 31 a1.8 1.8 0 1 0 3.6 0 a1.8 1.8 0 1 0 -3.6 0Z", "#2b1458"),
  ],
  milk: [
    shape("M20 10 L44 10 L40 58 L24 58 Z", "#ffffff", "#3a86ff", 3),
    shape("M21.5 22 L42.5 22 L39.5 56 L24.5 56 Z", "#eaf4ff"),
    shape("M22 22 L42 22", "none", "#9fd8ff", 3),
  ],
  dog: [
    shape("M14 34 a18 18 0 1 0 36 0 a18 18 0 1 0 -36 0Z", "#f2d2b4", "#8a5a20", 3),
    shape("M15 20 C5 24 6 44 14 47 C19 40 19 27 15 20 Z", "#8a5a20"),
    shape("M49 20 C59 24 58 44 50 47 C45 40 45 27 49 20 Z", "#8a5a20"),
    shape("M23.2 31 a2.8 2.8 0 1 0 5.6 0 a2.8 2.8 0 1 0 -5.6 0Z", "#2b1458"),
    shape("M35.2 31 a2.8 2.8 0 1 0 5.6 0 a2.8 2.8 0 1 0 -5.6 0Z", "#2b1458"),
    shape("M28 40 a4 3 0 1 0 8 0 a4 3 0 1 0 -8 0Z", "#2b1458"),
    shape("M30 46 C30 52 34 52 34 46 Z", "#ff5ca8"),
  ],
  book: [
    shape("M32 16 C24 10 12 10 6 14 L6 52 C12 48 24 48 32 54 Z", "#ffffff", "#5b2bc2", 3),
    shape("M32 16 C40 10 52 10 58 14 L58 52 C52 48 40 48 32 54 Z", "#ffffff", "#5b2bc2", 3),
    shape("M12 24 C18 22 22 22 26 24 M12 32 C18 30 22 30 26 32 M38 24 C42 22 46 22 52 24 M38 32 C42 30 46 30 52 32", "none", "#c9b8f0", 2.5),
  ],
  sun: [
    shape("M19 32 a13 13 0 1 0 26 0 a13 13 0 1 0 -26 0Z", "#ffc233", "#e08a00", 3),
    shape("M32 5 L32 13", "none", "#e08a00", 4),
    shape("M32 51 L32 59", "none", "#e08a00", 4),
    shape("M5 32 L13 32", "none", "#e08a00", 4),
    shape("M51 32 L59 32", "none", "#e08a00", 4),
    shape("M13 13 L18 18", "none", "#e08a00", 4),
    shape("M46 46 L51 51", "none", "#e08a00", 4),
    shape("M51 13 L46 18", "none", "#e08a00", 4),
    shape("M18 46 L13 51", "none", "#e08a00", 4),
  ],
  clock: [
    shape("M8 32 a24 24 0 1 0 48 0 a24 24 0 1 0 -48 0Z", "#ffffff", "#5b2bc2", 4),
    shape("M32 32 L32 17", "none", "#3b1e7a", 4),
    shape("M32 32 L43 38", "none", "#3b1e7a", 4),
  ],
  apple: [
    shape("M32 20 C22 12 8 18 10 34 C12 50 24 58 32 52 C40 58 52 50 54 34 C56 18 42 12 32 20 Z", "#ff4d6d", "#b3133f", 3),
    shape("M32 20 C32 14 34 9 38 6", "none", "#7a4a1e", 3),
    shape("M36 12 C42 8 48 10 48 10 C46 16 40 16 36 12 Z", "#4cd964"),
  ],
  house: [
    shape("M10 30 L32 10 L54 30", "none", "#b3133f", 4),
    shape("M16 28h32v26h-32Z", "#ffc36b", "#7a4a1e", 3),
    shape("M28 38h9v16h-9Z", "#7a4a1e"),
  ],
  snow: [
    shape("M32 6 L32 58", "none", "#3a86ff", 4),
    shape("M9.5 19 L54.5 45", "none", "#3a86ff", 4),
    shape("M9.5 45 L54.5 19", "none", "#3a86ff", 4),
    shape("M25 11 L32 17 L39 11", "none", "#3a86ff", 4),
    shape("M25 53 L32 47 L39 53", "none", "#3a86ff", 4),
  ],
  tree: [
    shape("M28 38h8v18h-8Z", "#7a4a1e"),
    shape("M14 26 a18 18 0 1 0 36 0 a18 18 0 1 0 -36 0Z", "#4cd964", "#1e7a44", 3),
  ],
  almond: [
    shape("M32 6 C46 18 48 40 32 58 C16 40 18 18 32 6 Z", "#c98a4b", "#7a4a1e", 3),
    shape("M32 16 C38 26 38 40 32 50", "none", "#7a4a1e", 2.5),
  ],
  star: [
    shape("M32 6 L39 24 L58 25 L43 37 L48 56 L32 45 L16 56 L21 37 L6 25 L25 24 Z", "#ffc233", "#e08a00", 3),
  ],
  banana: [
    shape("M14 14 C16 40 32 52 54 48 C56 47 56 43 53 42 C38 42 26 32 22 12 C21 9 14 10 14 14 Z", "#ffd84d", "#c98a00", 3),
    shape("M18 16 C22 34 34 44 50 45", "none", "#e0a800", 2.5),
  ],
  balloon: [
    shape("M32 6 C46 6 52 17 49 28 C46 38 38 44 32 44 C26 44 18 38 15 28 C12 17 18 6 32 6 Z", "#ff4d6d", "#b3133f", 3),
    shape("M28 44 L36 44 L32 49 Z", "#b3133f"),
    shape("M32 49 C28 53 36 56 32 61", "none", "#7a4a1e", 2.5),
  ],
  wheel: [
    shape("M8 32 a24 24 0 1 0 48 0 a24 24 0 1 0 -48 0Z", "#ffffff", "#3b1e7a", 6),
    shape("M32 10V54 M10 32H54 M16.5 16.5L47.5 47.5 M47.5 16.5L16.5 47.5", "none", "#8e74c9", 3),
    shape("M26 32 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0Z", "#ffc233", "#3b1e7a", 3),
  ],
  gift: [
    shape("M10 28h44v28h-44Z", "#ff5ca8", "#a01060", 3),
    shape("M7 18h50v11h-50Z", "#ff8cc4", "#a01060", 3),
    shape("M28 18h8v38h-8Z", "#ffc233"),
    shape("M32 18 C22 2 12 10 32 18 C42 2 52 10 32 18", "none", "#e08a00", 4),
  ],
  map: [
    shape("M6 14 L23 8 L41 14 L58 8 V50 L41 56 L23 50 L6 56 Z", "#dff7e8", "#1e7a44", 3),
    shape("M23 8 V50 M41 14 V56", "none", "#1e7a44", 2.5),
    shape("M12 44 C18 32 28 42 34 30", "none", "#3a86ff", 3),
    shape("M45 22 L53 30 M53 22 L45 30", "none", "#b3133f", 4),
  ],
  water: [
    shape("M32 5 C44 21 52 30 52 41 C52 52 43 59 32 59 C21 59 12 52 12 41 C12 30 20 21 32 5 Z", "#59bdf7", "#1f6fd0", 3),
    shape("M21 41 C21 48 25 51 30 52", "none", "#ffffff", 4),
  ],
  key: [
    shape("M6 32 a12 12 0 1 0 24 0 a12 12 0 1 0 -24 0Z", "#ffc233", "#c98a00", 3),
    shape("M14 32 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0Z", "#ffffff", "#c98a00", 3),
    shape("M30 32 H58 M46 32 V42 M55 32 V40", "none", "#c98a00", 5),
  ],
  candles: [
    shape("M14 26h10v24h-10Z", "#ffffff", "#5b2bc2", 3),
    shape("M40 26h10v24h-10Z", "#ffffff", "#5b2bc2", 3),
    shape("M19 6 C25 14 24 21 19 21 C14 21 13 14 19 6 Z", "#ffc233", "#e08a00", 2.5),
    shape("M45 6 C51 14 50 21 45 21 C40 21 39 14 45 6 Z", "#ffc233", "#e08a00", 2.5),
    shape("M8 54 H30 M34 54 H56", "none", "#8e74c9", 6),
  ],
  moon: [
    shape("M42 8 C24 8 12 20 12 34 C12 48 24 58 38 56 C46 55 52 50 54 45 C40 48 30 40 30 28 C30 19 35 12 42 8 Z", "#ffe08a", "#c98a00", 3),
  ],
} satisfies Record<string, readonly Shape[]>;

export type PictureName = keyof typeof PICTURES;

export function Picture(props: { readonly name: PictureName }): JSX.Element {
  const shapes = untrack((): readonly Shape[] => PICTURES[props.name]);
  return (
    <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
      <For each={shapes}>{({ d, fill, stroke, width }) => <path d={d} fill={fill} stroke={stroke} stroke-width={width} stroke-linecap="round" stroke-linejoin="round" />}</For>
    </svg>
  );
}

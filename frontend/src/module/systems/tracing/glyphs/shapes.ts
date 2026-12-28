// The strokes of the built-in set shapes: data of ../glyphs.ts, the same as _common/glyphs/shapes.json of the Rust crate.
import type { GlyphSet } from "../glyph-set";

export const shapes: GlyphSet = {
  set: "shapes",
  direction: "ltr",
  glyphs: [
    {
      label: "Circle",
      lane_width: 140,
      strokes: [
        "M500 180 C323 180 180 323 180 500 C180 677 323 820 500 820 C677 820 820 677 820 500 C820 323 677 180 500 180",
      ],
    },
    {
      label: "Square",
      lane_width: 140,
      strokes: [
        "M200 200 L800 200 L800 800 L200 800 L200 200",
      ],
    },
    {
      label: "Triangle",
      lane_width: 140,
      strokes: [
        "M500 180 L180 800 L820 800 L500 180",
      ],
    },
    {
      label: "Star",
      lane_width: 140,
      strokes: [
        "M500 140 L290 820 L840 390 L160 390 L710 820 L500 140",
      ],
    },
    {
      label: "Heart",
      lane_width: 140,
      strokes: [
        "M500 330 C440 220 280 200 220 300 C160 400 240 540 500 800",
        "M500 330 C560 220 720 200 780 300 C840 400 760 540 500 800",
      ],
    },
    {
      label: "Line",
      lane_width: 140,
      strokes: [
        "M200 500 L800 500",
      ],
    },
    {
      label: "Zigzag",
      lane_width: 140,
      strokes: [
        "M150 600 L290 400 L430 600 L570 400 L710 600 L850 400",
      ],
    },
    {
      label: "Spiral",
      lane_width: 140,
      strokes: [
        "M500 500 L507 499 L512 495 L516 488 L518 480 L517 471 L512 462 L505 454 L494 447 L481 443 L467 442 L451 446 L435 453 L421 465 L409 481 L400 500 L396 522 L396 546 L403 571 L415 594 L433 615 L457 633 L485 646 L516 652 L549 652 L583 644 L616 629 L646 606 L671 576 L689 540 L700 500 L702 457 L695 413 L678 371 L652 332 L617 298 L574 272 L526 255 L474 248 L420 253 L367 269 L317 297 L273 335 L238 383 L213 439 L200 500 L200 564 L214 627 L241 688 L281 743 L333 789 L395 823 L464 845 L537 851 L611 842 L683 818 L750 777 L807 723",
      ],
    },
  ],
};

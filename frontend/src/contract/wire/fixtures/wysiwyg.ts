// Typed mirror of fixtures/wysiwyg.json: WysiwygValue goldens, parsed. Written from the golden by the tooling that captured it; the
// tests check that it equals the golden, and tsc checks it against the hand-written types. Do not edit.
import type { WysiwygValue } from "../wysiwyg.ts";

export const rust = {
  "design-new-text": {
    version: "0.1.0",
    content: [
      {
        children: [
          {
            text: "Shalom שָׁלוֹם",
            element: "H1",
          },
        ],
      },
    ],
  } satisfies WysiwygValue,
  "design-default": {
    version: "0.1.0",
    content: [
      {
        children: [
          {
            text: "Shalom שָׁלוֹם",
            element: "H1",
          },
        ],
      },
    ],
  } satisfies WysiwygValue,
  "find-answer-question-field": {
    version: "0.1.0",
    content: [
      {
        children: [
          {
            text: "Questions appear here / שאלות מופיעות כאן",
            element: "P2",
          },
        ],
      },
    ],
  } satisfies WysiwygValue,
};

export const editor = {
  "initial-default": {
    version: "0.1.0",
    content: [
      {
        children: [
          {
            text: "Shalom שָׁלוֹם",
            element: "H1",
          },
        ],
      },
    ],
  } satisfies WysiwygValue,
  "initial-question-field": {
    version: "0.1.0",
    content: [
      {
        children: [
          {
            text: "Your question box",
            element: "P2",
          },
        ],
      },
    ],
  } satisfies WysiwygValue,
  "clear-value": {
    version: "0.1.0",
    content: [
      {
        children: [
          {
            text: "",
            element: "H1",
          },
        ],
      },
    ],
  } satisfies WysiwygValue,
  "empty-string": {
    version: "0.1.0",
    content: [
      {
        children: [
          {
            text: "",
            element: "H1",
          },
        ],
      },
    ],
  } satisfies WysiwygValue,
  "control-font-single": {
    version: "0.1.0",
    content: [
      {
        children: [
          {
            text: "Shalom שָׁלוֹם",
            element: "H1",
            font: "\"Roboto Slab - Regular\"",
          },
        ],
      },
    ],
  } satisfies WysiwygValue,
  "control-font-pair": {
    version: "0.1.0",
    content: [
      {
        children: [
          {
            text: "Shalom שָׁלוֹם",
            element: "H1",
            font: "\"Shesek FM Regular\", \"Architects Daughter - Regular\"",
          },
        ],
      },
    ],
  } satisfies WysiwygValue,
  "control-element-h1": {
    version: "0.1.0",
    content: [
      {
        children: [
          {
            text: "Shalom שָׁלוֹם",
            element: "H1",
          },
        ],
      },
    ],
  } satisfies WysiwygValue,
  "control-element-h2": {
    version: "0.1.0",
    content: [
      {
        children: [
          {
            text: "Shalom שָׁלוֹם",
            element: "H2",
          },
        ],
      },
    ],
  } satisfies WysiwygValue,
  "control-element-p1": {
    version: "0.1.0",
    content: [
      {
        children: [
          {
            text: "Shalom שָׁלוֹם",
            element: "P1",
          },
        ],
      },
    ],
  } satisfies WysiwygValue,
  "control-element-p2": {
    version: "0.1.0",
    content: [
      {
        children: [
          {
            text: "Shalom שָׁלוֹם",
            element: "P2",
          },
        ],
      },
    ],
  } satisfies WysiwygValue,
  "control-weight-200": {
    version: "0.1.0",
    content: [
      {
        children: [
          {
            text: "Shalom שָׁלוֹם",
            element: "H1",
            weight: 200,
          },
        ],
      },
    ],
  } satisfies WysiwygValue,
  "control-weight-400": {
    version: "0.1.0",
    content: [
      {
        children: [
          {
            text: "Shalom שָׁלוֹם",
            element: "H1",
          },
        ],
      },
    ],
  } satisfies WysiwygValue,
  "control-weight-700": {
    version: "0.1.0",
    content: [
      {
        children: [
          {
            text: "Shalom שָׁלוֹם",
            element: "H1",
            weight: 700,
          },
        ],
      },
    ],
  } satisfies WysiwygValue,
  "control-weight-900": {
    version: "0.1.0",
    content: [
      {
        children: [
          {
            text: "Shalom שָׁלוֹם",
            element: "H1",
            weight: 900,
          },
        ],
      },
    ],
  } satisfies WysiwygValue,
  "control-align-left": {
    version: "0.1.0",
    content: [
      {
        children: [
          {
            text: "Shalom שָׁלוֹם",
            element: "H1",
          },
        ],
      },
    ],
  } satisfies WysiwygValue,
  "control-align-center": {
    version: "0.1.0",
    content: [
      {
        children: [
          {
            text: "Shalom שָׁלוֹם",
            element: "H1",
          },
        ],
        align: "Center",
      },
    ],
  } satisfies WysiwygValue,
  "control-align-right": {
    version: "0.1.0",
    content: [
      {
        children: [
          {
            text: "Shalom שָׁלוֹם",
            element: "H1",
          },
        ],
        align: "Right",
      },
    ],
  } satisfies WysiwygValue,
  "control-font-size-24": {
    version: "0.1.0",
    content: [
      {
        children: [
          {
            text: "Shalom שָׁלוֹם",
            element: "H1",
            fontSize: 24,
          },
        ],
      },
    ],
  } satisfies WysiwygValue,
  "control-font-size-120": {
    version: "0.1.0",
    content: [
      {
        children: [
          {
            text: "Shalom שָׁלוֹם",
            element: "H1",
          },
        ],
      },
    ],
  } satisfies WysiwygValue,
  "control-color": {
    version: "0.1.0",
    content: [
      {
        children: [
          {
            text: "Shalom שָׁלוֹם",
            element: "H1",
            color: "#FF0000FF",
          },
        ],
      },
    ],
  } satisfies WysiwygValue,
  "control-color-none": {
    version: "0.1.0",
    content: [
      {
        children: [
          {
            text: "Shalom שָׁלוֹם",
            element: "H1",
          },
        ],
      },
    ],
  } satisfies WysiwygValue,
  "control-highlight-color": {
    version: "0.1.0",
    content: [
      {
        children: [
          {
            text: "Shalom שָׁלוֹם",
            element: "H1",
            highlightColor: "#FFFF00FF",
          },
        ],
      },
    ],
  } satisfies WysiwygValue,
  "control-highlight-color-none": {
    version: "0.1.0",
    content: [
      {
        children: [
          {
            text: "Shalom שָׁלוֹם",
            element: "H1",
          },
        ],
      },
    ],
  } satisfies WysiwygValue,
  "control-box-color": {
    version: "0.1.0",
    content: [
      {
        children: [
          {
            text: "Shalom שָׁלוֹם",
            element: "H1",
          },
        ],
      },
    ],
    boxColor: "#AFCBF4FF",
  } satisfies WysiwygValue,
  "control-box-color-none": {
    version: "0.1.0",
    content: [
      {
        children: [
          {
            text: "Shalom שָׁלוֹם",
            element: "H1",
          },
        ],
      },
    ],
  } satisfies WysiwygValue,
  "control-italic-true": {
    version: "0.1.0",
    content: [
      {
        children: [
          {
            text: "Shalom שָׁלוֹם",
            element: "H1",
            italic: true,
          },
        ],
      },
    ],
  } satisfies WysiwygValue,
  "control-italic-false": {
    version: "0.1.0",
    content: [
      {
        children: [
          {
            text: "Shalom שָׁלוֹם",
            element: "H1",
          },
        ],
      },
    ],
  } satisfies WysiwygValue,
  "control-underline-true": {
    version: "0.1.0",
    content: [
      {
        children: [
          {
            text: "Shalom שָׁלוֹם",
            element: "H1",
            underline: true,
          },
        ],
      },
    ],
  } satisfies WysiwygValue,
  "control-underline-false": {
    version: "0.1.0",
    content: [
      {
        children: [
          {
            text: "Shalom שָׁלוֹם",
            element: "H1",
          },
        ],
      },
    ],
  } satisfies WysiwygValue,
  "toggle-italic-off": {
    version: "0.1.0",
    content: [
      {
        children: [
          {
            text: "Shalom שָׁלוֹם",
            element: "H1",
          },
        ],
      },
    ],
  } satisfies WysiwygValue,
  "toggle-weight-off": {
    version: "0.1.0",
    content: [
      {
        children: [
          {
            text: "Shalom שָׁלוֹם",
            element: "H1",
          },
        ],
      },
    ],
  } satisfies WysiwygValue,
  "color-then-none": {
    version: "0.1.0",
    content: [
      {
        children: [
          {
            text: "Shalom שָׁלוֹם",
            element: "H1",
          },
        ],
      },
    ],
  } satisfies WysiwygValue,
  "box-color-then-none": {
    version: "0.1.0",
    content: [
      {
        children: [
          {
            text: "Shalom שָׁלוֹם",
            element: "H1",
          },
        ],
      },
    ],
  } satisfies WysiwygValue,
  "element-resets-leaf-marks": {
    version: "0.1.0",
    content: [
      {
        children: [
          {
            text: "Shalom שָׁלוֹם",
            element: "P1",
            italic: true,
          },
        ],
      },
    ],
  } satisfies WysiwygValue,
  "all-controls": {
    version: "0.1.0",
    content: [
      {
        children: [
          {
            text: "Shalom שָׁלוֹם",
            element: "P2",
            weight: 700,
            italic: true,
            underline: true,
            color: "#FF0000FF",
            highlightColor: "#FFFF00FF",
            fontSize: 24,
            font: "\"Shesek FM Regular\", \"Architects Daughter - Regular\"",
          },
        ],
        align: "Right",
      },
    ],
    boxColor: "#AFCBF4FF",
  } satisfies WysiwygValue,
  "rtl-align-right": {
    version: "0.1.0",
    content: [
      {
        children: [
          {
            text: "שָׁלוֹם עֲלֵיכֶם",
            element: "H1",
          },
        ],
        align: "Right",
      },
    ],
  } satisfies WysiwygValue,
  "two-paragraphs-align-center": {
    version: "0.1.0",
    content: [
      {
        children: [
          {
            text: "Shalom",
            element: "H1",
          },
        ],
        align: "Center",
      },
      {
        children: [
          {
            text: "עולם",
            element: "P1",
          },
        ],
        align: "Center",
      },
    ],
  } satisfies WysiwygValue,
  "two-paragraphs-element-h2": {
    version: "0.1.0",
    content: [
      {
        children: [
          {
            text: "Shalom",
            element: "H2",
          },
        ],
      },
      {
        children: [
          {
            text: "עולם",
            element: "H2",
          },
        ],
      },
    ],
  } satisfies WysiwygValue,
  "type-replaces-selection": {
    version: "0.1.0",
    content: [
      {
        children: [
          {
            text: "Hello",
            element: "H1",
          },
        ],
      },
    ],
  } satisfies WysiwygValue,
  "type-into-empty": {
    version: "0.1.0",
    content: [
      {
        children: [
          {
            text: "שלום",
            element: "H1",
          },
        ],
      },
    ],
  } satisfies WysiwygValue,
};

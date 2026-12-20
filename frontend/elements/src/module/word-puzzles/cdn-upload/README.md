# Word Puzzles media for the CDN

These files are not served from the repo. Upload `ui/` and `config/` to the media bucket so they
are served from `https://media.jigzi.org/ui/…` and `https://media.jigzi.org/config/…` with the same
paths:

| File | Served at | Used by |
|---|---|---|
| `ui/module/word-puzzles/edit/choose/{word-search,crossword}{,-hover}.png` | `ui/module/word-puzzles/edit/choose/…` | the "Choose a game" screen (`choose-mode-option`) |
| `ui/entry/jig/modules/large/word-puzzles{,-hover}.svg` | `ui/entry/jig/modules/large/…` | the module picker and the JIG editor's module window |
| `ui/entry/jig/modules/small/word-puzzles.svg` | `ui/entry/jig/modules/small/…` | the JIG editor sidebar |
| `ui/fonts/Noto_Sans_Hebrew/NotoSansHebrew-Variable.ttf` (+ `OFL.txt`) | `ui/fonts/Noto_Sans_Hebrew/…` | Hebrew puzzles in the player |
| `config/module/_header/tips/word-puzzles.json` | `config/module/_header/tips/word-puzzles.json` (the media root, not `ui/`) | the editor header's tips |

Until they are uploaded nothing looks broken: the choose screen shows inline illustrations, the
picker and sidebar show the Answer This icons, and Hebrew text uses Assistant.

`_source/` holds the SVG sources of the choose-mode PNGs (rendered at 340 × 340); it is not for
upload.

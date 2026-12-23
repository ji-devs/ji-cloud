# How Jigzi looks

There's no official brand guide. This was worked out in December 2026 from the
live site and the code. If the team decides something different, update it here.

## Character

"Joyful Jewish Learning." Bright, friendly and confident: big flat areas of
color, heavy rounded headings, lots of white, and hand-textured characters (the
"Jigglings") with one eye or a big smile. Playful, but never messy or babyish:
teachers do real work here.

## Color

Defined in `frontend/apps/static/head.css`. Always use the variables.

| Use | Variables |
|---|---|
| Main action (one per screen): Search, Continue, Create a JIG | `--main-red` (coral), hover `--dark-red-1` |
| Other actions, links, selected items | `--dark-blue-1`, hover `--dark-blue-3`; small text links `--dark-blue-2` |
| Brand backgrounds and highlights | `--main-blue`, `--light-blue-6` |
| Headings | `--dark-blue-4`, or `--dark-blue-8` (navy) |
| Body text | `--dark-gray-6`; quieter text `--dark-gray-5` |
| Panels and soft backgrounds | `--light-blue-1`, `--light-blue-2`, `--light-blue-3` |
| Borders and dividers | `--light-gray-2`, `--light-blue-4` |
| Accents and banners | `--main-yellow`, with navy text |
| Success | `--main-green`, `--dark-green-1` |
| Errors | `--red-alert`, on `--light-red-alert` |

- Coral means "do this", not "something is wrong". Errors use `--red-alert`.
- **Contrast:** white on coral (2.8:1), `--main-blue` (3.1:1) or green (1.9:1) is
  hard to read. Keep it to short, bold labels at 16px or more, and never use it
  for small text or sentences. Leave the existing `button-rect` labels as they
  are. Safe for text on white: `--dark-gray-5`,
  `--dark-gray-6`, `--dark-blue-2`, `--dark-blue-4` and navy. `--dark-gray-3` and
  lighter are only for large text or decoration.
- The `--ai-*` variables in the AI Creator are copies of these colors. Don't use
  them in new work.

JIGs themselves use **themes** (`frontend/config/themes.json`), so inside a
module's content use the theme's colors and fonts, not these.

## Type

Poppins everywhere in the interface.

- Page headings: 32px or more, weight 800-900
- Section headings: 20-24px, weight 600-700
- Body: 16px; interface text 14px; 13px only for secondary details
- Labels and buttons: weight 600

The interface is in English, but content is often Hebrew. Leave room for vowel
marks (nikud) above and below letters: don't use tight line heights or clip
overflow.

## Shape and space

- Pill-shaped buttons. Cards and inputs have 12-16px corners, small items 8px.
- Space in steps of 4: usually 8, 12, 16 and 24px.
- One soft shadow, for things that float: `0 3px 6px 0 rgba(0, 0, 0, 0.16)`, or
  `0 3px 16px 0 rgba(0, 0, 0, 0.16)` for popups. Flat otherwise.
- Motion is short (0.2-0.3s) and explains something.

## Components to reach for first

In `frontend/elements/src/core`:

| Need | Element |
|---|---|
| Button or button-like link | `button-rect` (`color`, `kind`: filled, outline, text; `size`) |
| Icon button | `fa-button`, `button-icon` |
| Icon | `fa-icon` (Font Awesome Pro) |
| Form field with label, hint and error | `input-wrapper` around the input |
| Dropdown, checkbox, switch, search | `input-select`, `input-checkbox`, `input-switch`, `input-search` |
| Popup | `popup-body` inside an overlay (`overlays/`) |
| "Are you sure?" | `modal-confirm` |
| Menu | `menu-kebab` with `menu-line` |
| Tabs | `menu-tabs` |
| Hints and errors next to something | `overlay-tooltip-info`, `overlay-tooltip-error` |
| Waiting | `window-loader-block`, or the skeleton in `loaders/` |
| Interface images | `img-ui`; images from the library use `img-ji` |

## Words

Friendly, direct and short, in American English and sentence case. "JIG" is
always in capitals, and "Jigzi" isn't. Speak to teachers as capable
professionals, and to children in very few words.

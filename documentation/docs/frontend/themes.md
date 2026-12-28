# Themes

Themes are the sets of colors, fonts and backgrounds that JIGs and modules can use, such as `jigzi` or `chalkboard`.
{ .lead }

## Where they're defined

- Colors and fonts: `frontend/config/themes.json`. The font files are listed in `frontend/config/fonts.json`.
- Images: the media CDN, under `ui/theme/<theme-id>/` (for example `ui/theme/<theme-id>/bg.jpg`)

## Adding a theme

1. Add it to `frontend/config/themes.json`.
2. Add a variant at the end of `ThemeId` in `shared/rust/src/domain/module/body.rs`. Its JSON key is the variant name in kebab-case, unless it has a `#[strum(serialize = "...")]`.
3. Run `task contract:generate`, which adds the variant to the TypeScript type `ThemeId`. Commit the result.
4. Add it to `THEME_IDS` and `THEME_ID_STR` in `frontend/src/lib/themes.ts`. The order of `THEME_IDS` is the order in the theme picker. `task frontend:check` fails until the second one has it.
5. Upload its images to the media CDN under `ui/theme/<theme-id>/`.

!!! danger "Add new variants at the end of `ThemeId`"
    The JIG `theme` column stores the variant's **position** as an `i16`, and module bodies store its **name**. Reordering, removing or renaming variants changes the theme of existing JIGs.

## How the code uses them

- `frontend/src/lib/themes.ts` is the only reader of the two JSON files. It has the lookups on a `ThemeId`: colors, fonts, images, labels.
- A player loads only the fonts that the activity and its theme name (`fontsUsed`) before it shows. The browser loads another one when a text uses it. Editors and Legacy activities load all of them.
- `frontend/src/ui/styles/theme-vars.ts` sets CSS variables for each theme's colors and fonts (`--theme-<id>-...`) on the document root when a module page starts.
- `frontend/src/module/systems/theme/` is the theme picker of the module editors.

Modules can use these however they like, for example to pick a theme based on runtime conditions.

*Checked against the code on 2026-12-25.*

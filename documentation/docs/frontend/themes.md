# Themes

Themes are the sets of colors, fonts and backgrounds that JIGs and modules can use, such as `jigzi` or `chalkboard`.
{ .lead }

## Where they're defined

- Colors and fonts: `frontend/config/themes.json`
- Images: the media CDN, under `ui/theme/<theme-id>/` (for example `ui/theme/<theme-id>/bg.jpg`)

## Adding a theme

1. Add it to `frontend/config/themes.json`.
2. Add a variant to `ThemeId` in `shared/rust/src/domain/module/body.rs`. Its JSON key is the variant name in kebab-case, unless it has a `#[strum(serialize = "...")]`.
3. Upload its images to the media CDN under `ui/theme/<theme-id>/`.

!!! danger "Add new variants at the end of `ThemeId`"
    The JIG `theme` column stores the variant's **position** as an `i16`, and module bodies store its **name**. Reordering, removing or renaming variants changes the theme of existing JIGs.

## How the code uses them

- **Rust:** `frontend/apps/crates/utils/src/themes.rs` embeds the JSON at compile time and adds helpers to `ThemeId`, such as `get_colors`, `css_var_color` and `map_theme`.
- **Elements:** `frontend/elements/src/_themes/themes.ts` imports the same JSON and sets CSS variables for each theme's colors and fonts (`--theme-<id>-...`) on the document root.

Modules can use these however they like, for example to pick a theme based on runtime conditions.

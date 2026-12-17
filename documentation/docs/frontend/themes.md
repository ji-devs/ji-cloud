# Themes

Themes are the color and font sets a module can use (e.g. `jigzi`, `chalkboard`).

## Configuring existing themes

Themes are defined in `frontend/config/themes.json`. Their images live on the media CDN under `ui/theme/<theme-id>/` (e.g. `ui/theme/<theme-id>/bg.jpg`).

## Adding a new theme

1. Add it to `frontend/config/themes.json`.
2. Add a variant to `ThemeId` in the shared crate (`shared/rust/src/domain/module/body.rs`). **Add it at the end**: the JIG `theme` column stores the variant's position as an `i16`, so reordering or removing variants changes existing JIGs' themes. Don't rename variants either: module bodies store the theme by its serde name. The variant's JSON key is its kebab-case name (strum), unless it has a `#[strum(serialize = "...")]`.
3. Upload its images to the media CDN under `ui/theme/<theme-id>/`.

## How the code reads it

- Rust: `frontend/apps/crates/utils/src/themes.rs` embeds the JSON at compile time, parses it with Serde on first use, and provides helpers on `ThemeId` (`get_colors`, `css_var_color`, `map_theme`, ...).
- Elements: `frontend/elements/src/_themes/themes.ts` imports the same JSON, with loose TypeScript types, and sets CSS variables for each theme's colors and fonts (`--theme-<id>-...`) on the document root.

Modules are free to use these however they like, e.g. to pick a theme based on runtime conditions.

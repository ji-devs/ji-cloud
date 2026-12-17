# Directory structure

Where elements live in `frontend/elements/src`, and how to name directories.
{ .lead }

## Top-level directories

- **core**: used everywhere, e.g. `buttons`, `images`, `inputs`, `page-header`
- **entry**: elements for one app, following the app names (`home`, `user`, `asset`, ...)
- **module**: elements for the module editors and players, one directory per module kind, plus `_common` and `_groups`
- **_bundles**: one `imports.ts` per app, listing the elements it uses. This is what gets built to `custom-elements.js`.
- **_styles**, **_themes**: shared styles and theme CSS variables
- **generic**: a few generic building blocks (`generic/buttons/flex.ts`)
- **mock**: example elements for Storybook

## Patterns at any level

- **_common**: used by this directory's siblings and their children (but not its parent)
- **pages**: full pages (not used consistently)
- **buttons**, **sections**, **widgets**, etc.: what they sound like, used in this directory and deeper. The name can also be specific to a one-off element.

## Imports

Import elements with the `@elements/...` alias (and TypeScript utilities with `@utils/...`, from `frontend/ts-utils`).

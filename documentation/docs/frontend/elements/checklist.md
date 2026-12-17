# Checklist

Go through this before opening a pull request into `sandbox`.
{ .lead }

## Elements

Think of elements as the raw materials for building the app.

- [ ] The element's static data is hardcoded in it, not passed in as properties.
- [ ] Elements are composed from other elements, to keep things DRY.
- [ ] The element's name matches its file name.
- [ ] There are no unused properties.
- [ ] Every property has the correct attribute conversion type.
- [ ] Enums or unions are used instead of primitive types where they fit.
- [ ] Properties have sensible defaults, rather than relying on a Storybook mock to set them.
- [ ] Displayable strings are outside the render function (or at least outside the returned `html`) and prefixed with `STR_`.
- [ ] Templates use lit-html's `nothing` instead of `null` or `""`.
- [ ] Multiple conditions use the [suggested conditional syntax](code-style.md#favor-a-declarative-code-style).
- [ ] Colors come from top-level CSS variables.
- [ ] Inheritance is used where it helps, such as for reusing styles.

!!! tip "Think about how the element will be used"
    Don't just wrap a block of HTML and CSS. Containers with nothing but slots and styles are fine, and so are static elements with no properties, or large elements that hide a lot of complexity when that's what's needed. Splitting this way often turns something like `my-custom-page` into a generic, reusable container that just gets slotted with the page's content.

## Stories

!!! warning "Storybook is no longer maintained"
    Only relevant if you still use `frontend/storybook`, which hasn't changed since February 2024.

Think of stories as temporary prototypes for QA, app reference or element tests.

- [ ] The story mostly configures and composes elements for interactivity; static data has moved into the element.
- [ ] If it corresponds to an element, its name and directory match the element's.
- [ ] The Storybook title nesting matches the directory structure.
- [ ] Args and props are defined properly (the VS Code snippet helps).
- [ ] Each control has the right type, such as radios for unions and enums.
- [ ] It uses HTML directly rather than importing component functions, so the HTML is easy to copy (Storybook's "view source" has a bug with the latter).
- [ ] Displayable strings are outside the render function and prefixed with `STR_`.

## Both

- [ ] Files are in the right place in the directory structure.
- [ ] Temporary code is cleaned up. It's fine to commit it along the way, as long as a later commit removes it before the PR.
- [ ] The branch is rebased on `sandbox`.

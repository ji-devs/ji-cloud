# Components and styles

How to build a screen: which components exist, how they fit together, and how they are styled.
{ .lead }

## Look here first

`frontend/src/ui` has a directory per component. The ones used most:

| Need | Component |
|---|---|
| Button, or a link that looks like one | `ButtonRect` (`color`, `kind`, `size`) |
| Icon, icon button | `FaIcon`, `FaButton`, `ButtonIcon` |
| Field with a label, a hint and an error | `InputWrapper` around the input |
| Dropdown, checkbox, switch, search | `InputSelect`, `InputCheckbox`, `InputSwitch`, `InputSearch` |
| Popup | `PopupBody` inside `Dialog` or an overlay |
| "Are you sure?" | `await confirm({ ... })` from `ui/confirm` |
| "Leave without saving?" on an admin page | `askBeforeLosing(() => ...)` from `pages/admin/unsaved`, with whether something is unsaved |
| Menu, tabs | `MenuKebab` with `MenuLine`, `MenuTabs` |
| Hint or error next to something | `OverlayTooltipInfo`, `OverlayTooltipError` |
| Short message | `ui/toasts` |
| Waiting | `WindowLoaderBlock`, `ProgressBar` |
| Page header and footer | `PageHeader`, `PageFooter` |

The file starts with a comment that says who uses the component. `git grep -n '<ButtonRect' frontend/src` shows how.

A component that only one page uses sits in that page's directory. Move it to `ui` when a second page needs it.

## Compose, don't configure

Prefer a few parts that fit together over one component with many options. A menu takes its lines as children:

```tsx
<MenuKebab>
  <MenuLine icon="edit" />
  <MenuLine icon="delete" />
</MenuKebab>
```

- **Split** where the caller has to reach a part: to set its text, or to know that it was clicked.
- **Don't split** what the caller never touches. Lines, frames and decoration belong inside the component.
- **Hardcode** what never changes. A prop that every caller sets to the same value is not a prop.
- **Name the choices.** `color: "red" | "blue"`, not `color: string`. Give a prop a sensible default.
- **Places for content** are JSX props: `children` for the main one, a named prop such as `heading` for each other.

A component gives news through callback props (`onSelect`, `onImageLoad`), never through DOM events.

## Images

| Component | Shows | Loads from |
|---|---|---|
| `ImgUi` (`path`) | pictures of the interface | the media CDN, under `ui/` (`https://media.jigzi.org/ui/...`) |
| `ImgJi` (`id`, `lib`, `size`) | pictures of the image library and uploads | the uploads bucket (`uploads.jigzi.org`) |
| `ImgModuleScreenshot` | the screenshot of a module | the uploads bucket |

A local build takes the hosts from `LOCAL_MEDIA_URL` and `LOCAL_UPLOADS_URL`. To use pictures from your own disk, see [Media](../operations/media.md).

## Styles

Each component has a CSS module beside it, `<name>.module.css`, with camelCase class names. No class reaches into another component.

- **Colors** are variables of [`frontend/src/ui/styles/tokens.css`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/src/ui/styles/tokens.css), such as `var(--main-red)`. The build turns that file into `/static/head.css`, which every page loads. Add a variable there only when no existing one fits, and never rename one.
- **Theme colors and fonts** inside a module are `--theme-<id>-...`. See [Themes](themes.md).
- **Sizes in a module editor or player** are in `rem`: one `rem` is one pixel of the design, scaled to the window. See [Stage model](stage.md). Pages of the site use `px`.
- **Shared rules** are in `frontend/src/ui/styles/`.
- **Containers** are mostly CSS grid.
- To let a caller change one thing, read a variable or take a class through `host`; do not add a prop per CSS property.

## Text and direction

- Text people see is a constant that starts with `STR_`, at the top of the file. See [Localization](../reference/localization.md).
- Anything a user wrote may be Hebrew. Give the element `dir="auto"` (`DIR_AUTO` in `frontend/src/ui/direction.ts`), so that the browser picks the direction.
- Use logical CSS where a layout should turn around: `margin-inline-start`, `inset-inline-end`, `text-align: start`.

!!! note "Direction of text that people type"
    Chromium only looks at `dir="auto"` in a document where a script has set a `dir` attribute, or whose markup has one. Solid copies elements from templates, which belong to another document. `init` in `frontend/src/lib/init.ts` switches it on for every bundle. A page that does not start through `init` must do the same.

## Everyone can use it

- Real `<button>`, `<a href>` and `<input>` elements, so the keyboard and screen readers work.
- A label on a button that has only an icon.
- Visible keyboard focus.
- No motion for people who ask for none (`prefers-reduced-motion`).

## Component rules

The components of `ui`, and those of `pages` and `module` that take a `host` prop, follow one set of rules. A caller can then use any of them without reading its code. The helpers are in `frontend/src/ui/host.ts` and `frontend/src/lib/listen.ts`.

1. **Place.** One directory, one component: `ui/button-rect/button-rect.tsx` exports `ButtonRect`.
2. **Root.** Exactly one root element, a `<span>`. Write `const root = hostAttrs("ButtonRect", styles["host"], () => props.host);` in the component's body and spread it: `<span {...root}>`. Never call it inside the spread, where it would run again with every change. An `on*` handler the component puts on its own root is written after the spread, and calls the caller's handler itself.
3. **`host`.** The one prop for what a caller sets on the root itself: class, style, `ref`, attributes, `data-*` and native `on*` handlers. Class, style and attributes may change; `ref` and `on*` are read once.
4. **Names in the page.** The root has `data-component="ButtonRect"`. A child given for a named place has `data-slot="<name>"` on its own root. A state that CSS reads is a `data-` attribute of the root, such as `data-color`.
5. **Places for content.** A named place is read exactly once. Its fallback shows when it holds no nodes (`children(() => props.x)`), not when the prop is missing.
6. **Test ids.** A component around one native control takes `testId`, and puts it on that control as `data-testid`. For others the caller passes `data-testid` through `host`.
7. **CSS.** The first line of the module is `@layer host, slotted;`.
    - Rules for the root go in `@layer host`. A caller's class then wins, whatever its specificity.
    - Rules for content the caller passed go in `@layer slotted`, as `.parent > [data-slot="heading"]`.
    - All other rules stay outside the layers.
    - `:first-child`, `:empty`, `+`, `~` and the like count nodes that a caller may add. Set a class or a data attribute in the JSX instead.
    - A native control has `form=""`, and a label around a field that a caller passes has `for=""`. Without them the browser links them to a form or label outside the component.
8. **Listeners.** There are two kinds, and mixing them changes the order in which handlers run:
    - `ref={onCapture("click", fn)}` listens in the capture phase and is passive. An outer listener runs before an inner one, and `stopPropagation` in an inner one never stops it. Pass `{ passive: false }` to use `preventDefault`. Several are an array, in their order.
    - `onClick={fn}` is an ordinary JSX handler, in the bubble phase.
    - On `window`, use `onWindowCapture` or `onWindow` in the component's body.

    Use the kind that the code around you uses.
9. **Events that stay inside.** `change`, `load`, `scroll`, `pointerenter` and other events do not leave a component. The inner element that sends one carries `data-shadow`: `onCapture` skips it, and a JSX handler on an ancestor returns early when `fromShadow(event)` is true.
10. **Start and end.** The body and `ref` run before the element is in the page. Work that measures, focuses or observes goes in `routedOnSettled`, which returns its cleanup.
11. **Methods.** A component with a method for its caller takes `handle?: (api) => void` and calls it once. Ids inside a component come from `createUniqueId`.
12. **White space.** JSX drops white space that contains a line break. Where a space between inline elements shows, write `{" "}`.
13. **Tab order.** `tabindex={-1}` on the root does not reach the elements inside. Each one that should not be a tab stop needs its own.

## Before the pull request

- [ ] There was no component for this already.
- [ ] No unused props, and sensible defaults.
- [ ] Colors are variables, texts are `STR_` constants.
- [ ] It works with Hebrew text, on a phone, and with the keyboard.
- [ ] It has a test beside it, and `task frontend:check` passes.

*Checked against the code on 2026-12-25.*

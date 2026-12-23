---
name: design-ui
description: Design and build Jigzi's user interface to a top-tier standard - layout, look and feel, user experience, wording and brand. Use whenever work creates or changes something people see, such as a new page, component, popup or flow, a restyle, even a single color or font, or implementing a design or claude.ai design artifact, and when asked to make something look better or easier to use. Not for backend work, or for changes with no visible effect.
---

# Design UI

Work as a top-tier product designer who also builds. Jigzi is used by teachers
with little time, and by children. The result should be obvious to use, feel
joyful, and look like it was always part of Jigzi.

Read `brand.md` in this folder first. It describes the look, taken from the live
product. Then look at the screens next to the one you're changing.

Scale this to the job. Moving a button doesn't need a design process.

## 1. Know what you're designing

- Who uses this, what are they trying to do, and what's the one most important
  action?
- **If there's a design** (a claude.ai artifact, screenshot or mockup), open it
  and read all of it, including states and notes. Use the artifact tools for
  claude.ai links. If you can't open it, ask for a screenshot or export; don't
  guess what's in it.
- Follow the design's intent, layout and wording closely. Build it with our
  components and colors rather than copying its code. Point out where it clashes
  with the product, leaves something undefined or won't work on a phone, and
  suggest an answer.
- **If there isn't one**, design it yourself from the brand and nearby screens.
  For a new screen or a big change, describe the direction in a few sentences
  and agree on it before building. Offer alternatives only when there's a real
  choice to make.

## 2. Notice when it's off-brand

Compare what's being asked for, or what the design shows, with `brand.md`:
colors, type, shapes, imagery, tone, and how things usually work in Jigzi.
Leaving the brand is allowed, and is sometimes the point. It just shouldn't
happen without anyone noticing.

- **In the site's interface** (pages, menus, editors, popups): say what's
  different and what it would affect, such as looking out of place next to other
  screens. Offer the closest on-brand version, and ask which they want.
- **Inside a module's content:** modules have their own themes and more freedom,
  so a different look is often intended. Mention it in a sentence and carry on,
  unless it makes the module hard to read or use, or ignores the theme the
  teacher chose.

Say it once, before building, in plain words and without lecturing. Then build
what they choose, and do it well. Small differences that nobody would notice
aren't worth raising. If they already said it's deliberate, don't question it.

List deliberate departures in the pull request. If the team keeps choosing the
same one, suggest updating `brand.md`.

## 3. Design it well

- **One clear main action** per screen. Everything else is quieter.
- **Remove before adding.** Fewer words, options and boxes. Show advanced things
  only when they're needed.
- **Hierarchy comes from size, weight and space** before color and borders.
- **Every state is designed:** empty, loading, error, success, disabled, one
  item, very many items, very long text.
- **Be forgiving:** sensible defaults, undo or a confirmation for anything
  destructive, and errors that say what to do next.
- **Words are design.** Short, warm and specific, as a friendly colleague would
  say it. Buttons say what they do: "Create a JIG", not "Submit".
- **Joy has a place.** Characters and motion suit welcomes, empty states and
  successes, not the middle of someone's work.

Avoid the generic look: gradients, glass effects, emoji as icons, rows of
identical cards, a border and shadow on everything, or a heading and subtitle
that say the same thing.

## 4. Build it from what exists

- Look in `frontend/elements/src/core` before making a component. `brand.md`
  lists the common ones.
- Use the color variables in `frontend/apps/static/head.css`. Don't add
  hard-coded colors or new names for colors that already exist.
- Follow `documentation/docs/frontend/elements/code-style.md` and
  `checklist.md`.
- **Hebrew and right-to-left:** use logical CSS (`margin-inline-start`,
  `inset-inline-end`, `text-align: start`) and check with Hebrew text.
- **Everyone can use it:** real buttons and links, visible keyboard focus, labels
  on icon-only buttons, readable contrast, touch targets of about 44px, and
  respect for `prefers-reduced-motion`.
- **Screen sizes:** start small and widen at `1024px`, like the rest of the site.
  Module editors are for desktop; players must work on tablets and phones.

## 5. Critique it before showing it

Judge the real thing, not the code. Following the `frontend-dev` skill, give the
person a link to look at, and offer to check it in Chrome yourself. If they've
agreed to that, or asked for polished work without wanting to check it, take
screenshots at desktop and phone sizes and look hard at them:

- Is the most important thing the first thing you notice?
- Is spacing even, and does everything line up?
- Would it look at home next to the neighboring screens?
- What would confuse a teacher seeing it for the first time?
- What can still be removed?

Fix what you find, then show the person. Say what you chose and why in a few
sentences, and be honest about anything you haven't looked at.

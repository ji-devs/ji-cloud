---
name: start-feature
description: Turn an idea for a new feature or a change in behavior into a branch and a short agreed plan, then build it. Use when someone describes something they want the product to do, such as "I want to add...", "can we let teachers...", "users keep asking for..." or "let's work on something new", even if they don't mention a plan or a branch. Not for questions, bug reports, small clear edits, or continuing work already underway.
---

# Start a feature

Get from an idea to the right thing being built, with as little ceremony as the
idea allows. The branch and code rules are in `CLAUDE.md`.

Scale this to the request. If it's small and clear, do step 1 and build. If the
person says "just do it", skip the questions and the plan, make sensible
choices, and list them at the end.

## 1. Get ready

If you don't know yet what they want to build, ask that first.

- Run `git fetch --prune origin` and `git status`.
- **Uncommitted changes:** say what they are and ask what to do with them. Don't
  stash, commit or discard them on your own.
- **Already on a work branch that isn't merged:** stay on it if the feature
  belongs with that work. If it's unclear, ask.
- **Otherwise:** create a branch with
  `git switch --no-track -c feature/<short-name> origin/sandbox`, then clean up
  merged branches as `CLAUDE.md` describes.

Tell the person which branch they're on in one sentence.

## 2. Look at the code

Do this before asking questions, so you don't ask what the code can answer.

- How does this part work today, and what will the feature touch?
- Is there something similar to reuse or extend?
- Does anything under "Easy to get wrong" in `CLAUDE.md` apply?

## 3. Ask what's unclear

Ask whatever you need to understand the feature properly, over as many rounds as
it takes. A big idea deserves a real conversation; a small one may need no
questions. Skip any question whose answer wouldn't change what you build.

Start with the questions that shape the rest, and suggest an answer to each where
you can. Ask about what people will see and do, not about technical choices.

Often worth asking:

- Who is it for: teachers, students, admins, visitors?
- What happens to JIGs and other content that already exist?
- Is it always on, or can someone turn it off? What's the default?
- What should happen in the awkward cases: empty, very long, Hebrew
  (right-to-left), on a phone?

## 4. Agree on a plan

Write it in the chat, in plain language. Keep it high level: what they need to
know to say yes or change direction. Leave out files, code structure and
step-by-step tasks unless they ask, or a technical choice affects what they get.
Don't save it as a file unless they ask.

- **What changes** for the people using it
- **What's not included**, if someone might expect it
- **Risks**, if there are real ones, and how you'll handle them
- **How we'll know it works**

Wait for a yes, or adjust it.

## 5. Build it

Build what was agreed. If something you find changes the plan, stop and say so
instead of quietly building something else.

For anything visible, use the `design-ui` skill. Offer to run it locally with the
`frontend-dev` skill, and give them the link so they can watch it take shape.

When it's finished, follow "Before calling something done" in `CLAUDE.md`. If
they want a pull request, start its description from the plan, updated to match
what was actually built.

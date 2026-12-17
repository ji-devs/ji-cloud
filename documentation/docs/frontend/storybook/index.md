# Writing stories

!!! warning "Storybook is no longer maintained"
    `frontend/storybook` hasn't changed since February 2024, and its deploy workflow is off. To see elements in action, run the app that uses them (see [Running apps](../../getting-started/dev-commands.md)). This page is kept for reference.

This page covers the idea; [Code style for stories](code-style.md) has the details.

We use Storybook for two purposes:

1. To preview and test elements.
2. As a reference for app development.

That means content in Storybook is temporary.

## Keep it simple

* Do _not_ have static, real data in a story. It should always be in an element.
* _Do_ have dynamic, mock data in a story, to simulate what happens at runtime.
* _Do_ use Controls and props to pass that mock data in.
* _Do_ keep the directory structure of stories in sync with the elements.

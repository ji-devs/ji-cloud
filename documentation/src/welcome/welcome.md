# Welcome to Ji Cloud!

This is the developer book for [Jigzi](https://jigzi.org), Jewish Interactive's platform for creating and playing learning activities ("JIGs"). Its code is the [ji-devs/ji-cloud](https://github.com/ji-devs/ji-cloud) repo, and this book lives in its `documentation` folder.

## Where things are

| | Release | Sandbox |
|---|---|---|
| Site | [jigzi.org](https://jigzi.org) | [sandbox.jigzi.org](https://sandbox.jigzi.org) (password-protected) |
| API (endpoints are defined in `shared/rust/src/api/endpoints`) | `api.jigzi.org` | `api.sandbox.jigzi.org` |
| Git branch that deploys it | `master` | `sandbox` |

Pull requests target `sandbox`. Releasing means bringing `master` up to date with `sandbox`.

## Getting started

- New to the frontend? Do the [frontend setup](../infrastructure/setup/requirements/frontend.md), then [run an app](../infrastructure/engineering/commands/commands.md).
- For the big picture, read the [Frontend overview](../frontend/overview.md) and the [Directory structure](../infrastructure/directory-structure/directory_structure.md).

## About this book

It's an [mdBook](https://rust-lang.github.io/mdBook/). To read it locally with live reload, run `mdbook serve` in `documentation/` (install with `cargo install mdbook`). The workflow that published it, `.github/workflows/documentation.yml.disabled`, is currently turned off, so the copy at [ji-cloud-sandbox-docs.firebaseapp.com/book](https://ji-cloud-sandbox-docs.firebaseapp.com/book) may be out of date.

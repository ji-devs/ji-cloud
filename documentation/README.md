# Jigzi developer book

Built with [Zensical](https://zensical.org). Pages are Markdown in `docs/`; the navigation is `nav` in `zensical.toml`.

With [uv](https://docs.astral.sh/uv/) and [Task](https://taskfile.dev/installation/) installed, from the repo root:

- `task docs:dev`: live preview at <http://127.0.0.1:8000/ji-cloud/book/>
- `task docs:build`: strict build into `site/` (fails on broken links, like CI)

Editing `zensical.toml` while `task docs:dev` is running stops the server ("Address already in use"); just start it again. Page edits reload normally.

`.github/workflows/documentation.yml` publishes it to GitHub Pages (<https://ji-devs.github.io/ji-cloud/book/>) on pushes to `sandbox`. To upgrade Zensical, run `uv lock --upgrade` and rebuild.

## Editing a diagram

The diagrams in `docs/assets/diagrams/*.drawio.svg` are SVG images with the draw.io diagram embedded in them.
Open one in [draw.io](https://www.drawio.com) (the desktop app, or app.diagrams.net), edit it, and save it in place
as `.drawio.svg`. The page that shows it picks up the change on the next build.


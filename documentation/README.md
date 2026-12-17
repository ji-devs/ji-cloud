# Jigzi developer book

Built with [Zensical](https://zensical.org). Pages are Markdown in `docs/`; the navigation is `nav` in `zensical.toml`.

With [uv](https://docs.astral.sh/uv/) and cargo-make installed:

- `cargo make dev`: live preview at <http://127.0.0.1:8000/ji-cloud/book/>
- `cargo make build`: strict build into `site/` (fails on broken links, like CI)

Editing `zensical.toml` while `cargo make dev` is running stops the server ("Address already in use"); just start it again. Page edits reload normally.

`.github/workflows/documentation.yml` publishes it to GitHub Pages (<https://ji-devs.github.io/ji-cloud/book/>) on pushes to `sandbox`. To upgrade Zensical, run `uv lock --upgrade` and rebuild.

## Editing a diagram

The diagrams in `docs/assets/diagrams/*.drawio.svg` are SVG images with the draw.io diagram embedded in them.
Open one in [draw.io](https://www.drawio.com) (the desktop app, or app.diagrams.net), edit it, and save it in place
as `.drawio.svg`. The page that shows it picks up the change on the next build. `tools/board-import/` records
how they were first made from the architecture whiteboard.


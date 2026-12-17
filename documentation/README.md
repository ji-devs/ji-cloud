# Jigzi developer book

Built with [Zensical](https://zensical.org). Pages are Markdown in `docs/`; the navigation is `nav` in `zensical.toml`.

With [uv](https://docs.astral.sh/uv/) and cargo-make installed:

- `cargo make dev`: live preview at <http://127.0.0.1:8000/ji-cloud/book/>
- `cargo make build`: strict build into `site/` (fails on broken links, like CI)

Editing `zensical.toml` while `cargo make dev` is running stops the server ("Address already in use"); just start it again. Page edits reload normally.

`.github/workflows/documentation.yml` publishes it to GitHub Pages (<https://ji-devs.github.io/ji-cloud/book/>) on pushes to `sandbox`. To upgrade Zensical, run `uv lock --upgrade` and rebuild.

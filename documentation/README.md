# Ji Cloud developer book

Built with [Zensical](https://zensical.org). Pages are Markdown in `docs/`; the navigation is `nav` in `zensical.toml`.

With [uv](https://docs.astral.sh/uv/) and cargo-make installed:

- `cargo make dev`: live preview at <http://127.0.0.1:8000/book/>
- `cargo make build`: strict build into `site/` (fails on broken links, like CI)

`.github/workflows/documentation.yml` publishes it on pushes to `sandbox` and `master`. To upgrade Zensical, run `uv lock --upgrade` and rebuild.

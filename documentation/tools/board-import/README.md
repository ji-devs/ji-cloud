# Board import (one-time)

This folder records how the **Architecture** section of the book was made. It was a one-time import of the
"ji-cloud architecture" whiteboard (claude.ai artifact, checked against commit `3f232e6`):

- `snapshot/`: the board's 515 elements, as read on 2026-12-17
- `import_board.py`: writes the pages under `docs/architecture/` and a `.drawio` file per diagram
- `export.sh`: turns each `.drawio` into an editable `.drawio.svg` with the draw.io CLI

**The `.drawio.svg` files in `docs/assets/diagrams/` are now the source of truth.** Edit them in draw.io;
don't re-run the import, which would overwrite those edits and the pages.

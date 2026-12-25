# Stage model

Module editors and players draw on a fixed design stage that is scaled to the window. The scaling lives in one module, `frontend/src/lib/stage.ts`.
{ .lead }

## Stages

| Stage | Design size | Used by |
|---|---|---|
| `STAGE_EDIT` | 1920 × 1080 (16:9), 40px horizontal margin | module editors |
| `STAGE_PLAYER` | 1920 × 1080 (16:9) | module players and the editor preview |
| `STAGE_LEGACY` | 1024 × 768 (4:3) | the Legacy player |

## rem is one design pixel

`/static/head.css` (built from `frontend/src/ui/styles/tokens.css`) sets the root font size to `1px`; `body` sets `16px` for ordinary text. When a stage is on the page, `startResizer` measures the stage's canvas, fits the design aspect ratio inside it, centred, and `setResizeOnDocumentRoot` rewrites the root font size to `scale` px. So `1rem` is one design pixel at the current scale everywhere on the page. Never introduce a 16px rem base and never scale the stage with a CSS transform.

## Variables on `:root`

| Property | Value |
|---|---|
| `font-size` | `<scale>px` |
| `--scale` | the scale (current width ÷ design width) |
| `--x`, `--y` | the stage's top-left corner in the window, px |
| `--width`, `--height` | the stage's current size, px |
| `--content-x`, `--content-y` | the stage padding, px |
| `--content-width`, `--content-height` | the size inside the padding, px |

These names are read by module and theme CSS and do not change. A resize is reported only when the result differs from the last one; the first measurement is compared with the all-zero value, so an empty canvas reports nothing.

## Coordinates

Saved positions are normalized to the stage (0 to 1), so they do not depend on the window size. `ResizeInfo` carries the current geometry, and these functions convert:

| Function | From → to |
|---|---|
| `getPosPx`, `getFixedPosPx` | window px ↔ stage px |
| `getPosNormalized`, `getPxNormalized` / `getPxDenormalized` | window or stage px ↔ normalized |
| `getPosRem`, `getElementPosRem`, `getElementPosPx` | window px or an element's corner → stage rem or px |
| `getSizeRem`, `getSizePx` | current px ↔ design px (rem) |
| `getSizeFull`, `getSizeDenormalized`, `getFullSizePx`, `fullSize` | sizes relative to the full stage |

The current `ResizeInfo` is shared by the page: `getResizeInfo()` reads it at once (a write is visible immediately), `resizeInfo()` is the reactive read for components and effects, and `setResizeInfo` writes both. A stage component starts the resizer in `routedOnSettled`, once its canvas is mounted, writes `setResizeOnDocumentRoot` and then `setResizeInfo` from the callback, and returns the cancel function so it stops when the component goes away. Starting it in a component body or a ref callback is rejected by Solid's dev build (`REACTIVE_WRITE_IN_OWNED_SCOPE`); that guard is wanted, and `stage.test.ts` mounts a component to pin both. Code that needs the value in the same tick reads `getResizeInfo()`.

```tsx
function Stage() {
  let canvas!: HTMLDivElement;
  routedOnSettled(() =>
    startResizer({ canvas, stage: STAGE_PLAYER }, (info) => {
      setResizeOnDocumentRoot(info);
      setResizeInfo(info);
    }),
  );
  return <div ref={canvas} />;
}
```

`marginX` stays in the stage sizes as data only; the fit does not use it.

*Checked against the code on 2026-12-25.*

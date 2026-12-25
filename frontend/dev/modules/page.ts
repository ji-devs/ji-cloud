// The markup of the developer page: every module kind with links to its editor and its player in every mode, and the
// document an editor or player runs in. Consumer: server.ts. Cases: server.test.ts.
import { CATALOG, editorPath, playerPath, type CatalogEntry } from "./catalog.ts";

export const STR_TITLE = "Module editors and players";
const STR_INTRO = "Every module kind on sample data, without a JIG, a sign-in or the API. A save lasts until you stop this server, and the player shows it.";
const STR_MODE = "Mode";
const STR_EDITOR = "Editor";
const STR_PLAYER = "Player";
const STR_LEGACY_NOTE = "A Legacy module cannot be edited: its editor is a blank page.";
const STR_MODE_REPLACED = "same sample as another mode";

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

const STYLE = `
  body { margin: 0 auto; max-width: 1200px; padding: 32px 24px; font: 15px/1.5 system-ui, sans-serif; color: #272727; background: #f3f8fe; }
  h1 { margin: 0; font-size: 26px; }
  p { margin: 8px 0 24px; max-width: 72ch; color: #606060; }
  section p { margin: 0 0 8px; font-size: 13px; }
  main { columns: 2 500px; column-gap: 20px; }
  section { break-inside: avoid; margin-bottom: 20px; padding: 16px 20px; background: #fff; border: 1px solid #d3ddea; border-radius: 12px; }
  h2 { margin: 0 0 8px; font-size: 18px; }
  h2 code, td.sample { font-size: 12px; font-weight: 400; color: #606060; }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: left; font-size: 12px; font-weight: 600; color: #606060; }
  th, td { padding: 4px 8px 4px 0; vertical-align: middle; }
  tr + tr td { border-top: 1px solid #e7edf0; }
  a { color: #2565d5; }
`;

function row(entry: CatalogEntry): string {
  const link = (href: string, text: string): string => `<a href="${escapeHtml(href)}" aria-label="${escapeHtml(`${text}: ${entry.kindName}, ${entry.label}`)}">${text}</a>`;
  return `<tr><td>${escapeHtml(entry.label)}</td><td>${link(editorPath(entry), STR_EDITOR)}</td><td>${entry.playable ? link(playerPath(entry), STR_PLAYER) : ""}</td><td class="sample">${entry.modeReplaced ? STR_MODE_REPLACED : ""}</td></tr>`;
}

export function listHtml(): string {
  const slugs = [...new Set(CATALOG.map(({ slug }) => slug))];
  const sections = slugs.map((slug) => {
    const entries = CATALOG.filter((entry) => entry.slug === slug);
    return `<section><h2>${escapeHtml(entries[0]?.kindName ?? slug)} <code>${slug}</code></h2>${slug === "legacy" ? `<p>${STR_LEGACY_NOTE}</p>` : ""}
<table><thead><tr><th>${STR_MODE}</th><th>${STR_EDITOR}</th><th>${STR_PLAYER}</th><th></th></tr></thead><tbody>${entries.map(row).join("\n")}</tbody></table></section>`;
  });
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${STR_TITLE}</title><style>${STYLE}</style></head>
<body><h1>${STR_TITLE}</h1><p>${STR_INTRO}</p><main>${sections.join("\n")}</main></body></html>`;
}

/**
 * The document of a bundle, from its source entry: what backend/pages/templates/spa.html gives a page of the local
 * target, less the outside services (analytics, Hotjar, Stripe) and the service worker.
 */
export function moduleHtml(bundle: string): string {
  return `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1"><title>Jigzi</title>
<link rel="stylesheet" type="text/css" href="/static/head.css">
<link href="https://fonts.googleapis.com/css2?family=Poppins:ital,wght@0,100;0,200;0,300;0,400;0,500;0,600;0,700;0,800;0,900;1,100;1,200;1,300;1,400;1,500;1,600;1,700;1,800;1,900&family=Roboto:wght@400;500&display=swap" rel="stylesheet">
</head><body><div id="root"></div><script src="/src/entries/${bundle}/index.tsx" type="module"></script></body></html>`;
}

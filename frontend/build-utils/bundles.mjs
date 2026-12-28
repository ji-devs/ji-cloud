import fs from 'node:fs';
import path from 'node:path';

// The bundle paths the pages server can ask for (backend/pages/src/templates/spa.rs SpaPage::as_str: the
// app pages, asset/{edit,play}, module/<kind>/{edit,play} and legacy/play), except dev/*, which is not ported.
// An entry lives at src/entries/<bundle>/index.tsx and builds to <bundle>/js/index.js.
export const BUNDLE_PATTERN = /^(home|user|community|admin|kids|classroom|asset\/(edit|play)|module\/[a-z][a-z-]*\/(edit|play)|legacy\/play)$/;

/** Every bundle that has an entry: the names the tasks take as APP, BUNDLE and ONLY. */
export function discoverBundles(entriesDir) {
  const found = [];
  const walk = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name === 'index.tsx') found.push(path.relative(entriesDir, dir).split(path.sep).join('/'));
    }
  };
  walk(entriesDir);
  return found.sort();
}

// Checks a .env file for values that Task's dotenv loader reads differently
// from the loaders of the tools themselves (node dotenv in the JS build, the
// dotenv crates in the backend). Task loads the root .env first and the tools
// do not override variables that are already set, so Task's reading wins.
//
// Five forms differ (measured with Task 3.53.1 and node dotenv 16.6.1):
//   1. a double-quoted value with a backslash other than \n or \r:
//      K="C:\Users\x"  -> Task: C:Usersx         tools: C:\Users\x
//   2. an unquoted value with a # that has no space before it:
//      K=abc#def       -> Task: abc#def          tools: abc
//   3. a double-quoted value with a $:
//      K="a$HOME"      -> Task expands $HOME     tools: a$HOME
//   4. an unquoted value with a $:
//      K=a$HOME        -> Task expands $HOME     tools: a$HOME
//   5. a line that uses a colon instead of an equals sign:
//      K: value        -> Task: K=value          tools: varies (node dotenv reads `K: v` but not `K:v`)
// Single-quoted values are read literally by both, so the fix for forms 1-4 is
// to wrap the value in single quotes; for form 5, write KEY=value.
//
// Usage: node check-env.mjs [file]   (default: .env in the repo root)
// Prints key names and line numbers only, never a value. A missing file passes.
// Exit status: 0 = fine, 1 = differing lines found, 2 = usage error.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

/** Returns [{ line, key, form, reason }] for the lines Task and the tools read differently. */
export function findDifferences(text) {
  const found = [];
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_.]*)\s*=\s*(.*)$/);
    if (!m) {
      const colon = lines[i].match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_.]*)\s*:/);
      if (colon) found.push({ line: i + 1, key: colon[1], form: 5, reason: 'uses "KEY: value"; Task reads it as an assignment, the tools do not all agree' });
      continue; // blank, comment or not an assignment
    }
    const [, key, rest] = m;
    const lineNo = i + 1;
    if (rest.startsWith("'")) continue; // single quotes: literal for both
    if (rest.startsWith('"')) {
      // The value runs to the next unescaped double quote, possibly on a later line.
      let body = rest.slice(1);
      let end = closingQuote(body);
      let j = i;
      while (end < 0 && j + 1 < lines.length) {
        j++;
        body += '\n' + lines[j];
        end = closingQuote(body);
      }
      const value = end < 0 ? body : body.slice(0, end);
      if (/\\(?![nr])/.test(value)) {
        found.push({ line: lineNo, key, form: 1, reason: 'double-quoted value contains a backslash other than \\n or \\r' });
      }
      if (value.includes('$')) {
        found.push({ line: lineNo, key, form: 3, reason: 'double-quoted value contains $' });
      }
      i = j;
      continue;
    }
    // Unquoted: a # right after a non-space character (or as the first character).
    if (/(^|[^\s])#/.test(rest)) {
      found.push({ line: lineNo, key, form: 2, reason: 'unquoted value contains # without a space before it' });
    }
    if (rest.includes('$')) {
      found.push({ line: lineNo, key, form: 4, reason: 'unquoted value contains $' });
    }
  }
  return found;
}

function closingQuote(s) {
  for (let k = 0; k < s.length; k++) {
    if (s[k] === '\\') { k++; continue; }
    if (s[k] === '"') return k;
  }
  return -1;
}

function main() {
  const args = process.argv.slice(2);
  if (args.length > 1) {
    console.error('usage: node check-env.mjs [file]');
    process.exit(2);
  }
  const file = path.resolve(args[0] ?? path.join(repoRoot, '.env'));
  const shown = path.relative(process.cwd(), file) || file;
  if (!fs.existsSync(file)) {
    console.log(`check-env: ${shown} does not exist; nothing to check.`);
    return;
  }
  const found = findDifferences(fs.readFileSync(file, 'utf8'));
  if (found.length === 0) {
    console.log(`check-env: ${shown} ok.`);
    return;
  }
  console.error(`check-env: ${shown} has values that Task reads differently from the tools (Task's reading would win):`);
  for (const f of found) console.error(`  ${shown}:${f.line} ${f.key}: ${f.reason} (form ${f.form})`);
  console.error('Fix: wrap the value in single quotes, e.g. KEY=\'...\' (single-quoted values are read literally by both); for form 5 write KEY=value.');
  console.error('See documentation/docs/getting-started/env.md, "Quoting values".');
  process.exit(1);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();

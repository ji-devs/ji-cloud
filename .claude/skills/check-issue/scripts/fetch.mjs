// Saves issues or pull requests to files so they can be scanned before anyone
// acts on them. It prints facts about the text and never the text itself,
// titles included: whoever runs this must not have read it yet.
//
// Usage: node fetch.mjs --list           the open issues and pull requests
//        node fetch.mjs <number>...      save these, one directory each
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { pathToFileURL } from 'node:url';

const REPO = 'repos/ji-devs/ji-cloud';
const TEAM = new Set(['OWNER', 'MEMBER', 'COLLABORATOR']);
const run = promisify(execFile);

async function gh(...args) {
  const { stdout } = await run('gh', ['api', ...args], { maxBuffer: 256 * 1024 * 1024 });
  return stdout;
}
const one = async (url) => JSON.parse(await gh(url));
async function all(url) {
  const items = [];
  for (let page = 1; ; page++) {
    const batch = await one(`${url}${url.includes('?') ? '&' : '?'}per_page=100&page=${page}`);
    items.push(...batch);
    if (batch.length < 100) return items;
  }
}

/** Signs of text meant to be missed by a person. Finding none proves nothing. */
export function hiddenText(text) {
  const found = [];
  if (/[\u200b\u2060-\u2064\ufeff]/u.test(text)) found.push('zero-width characters');
  if (/[\u{e0000}-\u{e007f}\u{e0100}-\u{e01ef}]/u.test(text)) found.push('invisible tag characters');
  if (/[\u202a-\u202e\u2066-\u2069]/u.test(text)) found.push('text direction overrides');
  if (/<!--/.test(text)) found.push('HTML comments');
  if (/[A-Za-z0-9+/]{200,}/.test(text)) found.push('a long encoded string');
  return found;
}

/**
 * One text file out of parts by different authors. Every line someone wrote starts with "| ", so a text can't
 * contain a line that passes for the header of another person's comment.
 */
export function render(parts) {
  return parts
    .map(({ kind, user, association, text }) => `=== ${kind} by ${user ?? 'unknown'} (${association ?? 'unknown'}) ===\n${quote(text ?? '')}\n`)
    .join('\n');
}

const quote = (text) => text.split(/\r\n|[\n\r\v\f\x85\u2028\u2029]/).map((line) => `| ${line}`).join('\n');

const part = (kind, x, text = x.body) => ({ kind, user: x.user?.login, association: x.author_association, text });

async function save(root, number) {
  const issue = await one(`${REPO}/issues/${number}`);
  const isPull = Boolean(issue.pull_request);
  const pull = `${REPO}/pulls/${number}`;
  // Before the rest: if a commit arrives meanwhile, merging with this sha fails instead of merging it unscanned.
  const headSha = isPull ? (await one(pull)).head.sha : undefined;
  const [comments, reviews, inline, commits, diff] = await Promise.all([
    all(`${REPO}/issues/${number}/comments`),
    isPull ? all(`${pull}/reviews`) : [],
    isPull ? all(`${pull}/comments`) : [],
    isPull ? all(`${pull}/commits`) : [],
    isPull ? gh('-H', 'Accept: application/vnd.github.diff', pull) : '',
  ]);
  const parts = [
    part('title', issue, issue.title),
    part('description', issue),
    ...comments.map((c) => part('comment', c)),
    ...reviews.map((c) => part('review', c)),
    ...inline.map((c) => part('comment on code', c)),
    ...commits.map((c) => ({ kind: 'commit message', user: c.author?.login, association: 'see description', text: c.commit.message })),
  ];
  const dir = path.join(root, String(number));
  await fs.mkdir(dir);
  const files = { 'text.txt': render(parts), ...(isPull && { 'changes.diff': diff }) };
  for (const [name, text] of Object.entries(files)) await fs.writeFile(path.join(dir, name), text, { mode: 0o600 });

  const everything = Object.values(files).join('\n');
  const outsiders = [issue, ...comments, ...reviews, ...inline].filter((x) => !TEAM.has(x.author_association)).length;
  return {
    number,
    kind: isPull ? 'pull request' : 'issue',
    headSha,
    files: Object.keys(files).map((name) => path.join(dir, name)),
    textsFromOutsideTheTeam: outsiders,
    hiddenText: hiddenText(everything),
    sha256: createHash('sha256').update(everything).digest('hex').slice(0, 12),
  };
}

async function main(args) {
  if (args.length === 1 && args[0] === '--list') {
    for (const x of await all(`${REPO}/issues?state=open`)) {
      console.log([x.number, x.pull_request ? 'pull request' : 'issue', x.author_association, `${x.comments} comments`, x.created_at.slice(0, 10)].join('\t'));
    }
    return;
  }
  if (args.length === 0 || args.some((a) => !/^\d+$/.test(a))) {
    console.error('usage: node fetch.mjs --list | <number>...');
    process.exit(2);
  }
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'check-issue-'));
  for (const n of new Set(args)) console.log(JSON.stringify(await save(root, n), null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(await fs.realpath(process.argv[1])).href) {
  try {
    await main(process.argv.slice(2));
  } catch (e) {
    // Not the error itself: it can carry the text that was fetched.
    console.error(`Failed, so nothing is cleared (${e?.code ?? 'unknown error'}). Check the number and that "gh api rate_limit" works.`);
    process.exit(1);
  }
}

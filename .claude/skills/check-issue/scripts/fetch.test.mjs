// Run: node --test .claude/skills/check-issue/scripts/fetch.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { hiddenText, render } from './fetch.mjs';

test('ordinary text, Hebrew and emoji included, has nothing hidden', () => {
  assert.deepEqual(hiddenText('The שלום button is broken 👩‍🏫\nhttps://jigzi.org/a?b=c'), []);
});
test('hidden text is found', () => {
  assert.deepEqual(hiddenText('a\u200bb'), ['zero-width characters']);
  assert.deepEqual(hiddenText('a\u{e0041}'), ['invisible tag characters']);
  assert.deepEqual(hiddenText('a\u202eb'), ['text direction overrides']);
  assert.deepEqual(hiddenText('<!-- x -->'), ['HTML comments']);
  assert.deepEqual(hiddenText('A'.repeat(200)), ['a long encoded string']);
});
test('each part names its author, and an empty description is fine', () => {
  assert.equal(render([{ kind: 'description', user: 'a', association: 'NONE', text: null }]), '=== description by a (NONE) ===\n\n');
});

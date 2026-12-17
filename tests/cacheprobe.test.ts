import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseMaxAge, parseUrlList } from '../src/parse.ts';

test('parses csv urls with a header row', () => {
  const text = 'url,note\nhttps://a.test/one,first\nhttps://b.test/two,second\n';
  assert.deepEqual(parseUrlList(text), ['https://a.test/one', 'https://b.test/two']);
});

test('reads max-age from cache-control', () => {
  assert.equal(parseMaxAge('public, max-age=120'), 120);
  assert.equal(parseMaxAge('no-store'), null);
});

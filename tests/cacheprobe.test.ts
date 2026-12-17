import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { parseMaxAge, parseUrlList, type CacheRecord } from '../src/parse.ts';
import { formatTable, probeUrl, readCliOptions, summarizeResponse } from '../src/cacheprobe.ts';

test('parses csv urls with a header row', () => {
  const text = 'url,note\nhttps://a.test/one,first\nhttps://b.test/two,second\n';
  assert.deepEqual(parseUrlList(text), ['https://a.test/one', 'https://b.test/two']);
});

test('handles quoted csv cells', () => {
  const text = 'url\n"https://a.test/path,with,commas"\n';
  assert.deepEqual(parseUrlList(text), ['https://a.test/path,with,commas']);
});

test('skips comments and non-http rows', () => {
  const text = 'url\n# comment\nftp://nope\nhttps://ok.test/x\n';
  assert.deepEqual(parseUrlList(text), ['https://ok.test/x']);
});

test('reads max-age from cache-control', () => {
  assert.equal(parseMaxAge('public, max-age=120, s-maxage=60'), 120);
  assert.equal(parseMaxAge('no-store'), null);
});

test('summarizes response headers', () => {
  const headers = new Headers({
    'cache-control': 'max-age=60',
    etag: '"abc"',
    'last-modified': 'Wed, 21 Oct 2015 07:28:00 GMT',
  });
  const record = summarizeResponse('https://a.test/x', 200, headers);
  assert.equal(record.maxAge, 60);
  assert.equal(record.etag, '"abc"');
});

test('probes a local head endpoint', async () => {
  const server = createServer((request, response) => {
    response.writeHead(200, { 'cache-control': 'max-age=30', etag: '"local"' });
    response.end();
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const record = await probeUrl(`http://127.0.0.1:${address.port}/data`, 'HEAD', 2000);
  await new Promise<void>((resolve) => server.close(() => resolve()));
  assert.equal(record.status, 200);
  assert.equal(record.maxAge, 30);
  assert.equal(record.etag, '"local"');
});

test('formats error rows', () => {
  const records: CacheRecord[] = [
    { url: 'https://a.test/x', status: null, maxAge: null, etag: null, lastModified: null, cacheControl: null, error: 'timeout' },
  ];
  assert.match(formatTable(records), /ERR/);
});

test('parses cli options', () => {
  const options = readCliOptions(['urls.csv', '--method', 'get', '--timeout', '500']);
  assert.equal(options.file, 'urls.csv');
  assert.equal(options.method, 'GET');
  assert.equal(options.timeoutMs, 500);
});

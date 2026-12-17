import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { parseMaxAge, parseUrlList, type CacheRecord } from './parse.ts';

export type CliOptions = {
  file: string;
  method: 'HEAD' | 'GET';
  timeoutMs: number;
  json: boolean;
};

export function readCliOptions(argv: string[]): CliOptions {
  const parsed = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      method: { type: 'string', default: 'HEAD' },
      timeout: { type: 'string', default: '10000' },
      json: { type: 'boolean', default: false },
    },
  });
  const file = parsed.positionals[0];
  if (!file) throw new Error('usage: cacheprobe urls.csv [--method HEAD]');
  const method = String(parsed.values.method ?? 'HEAD').toUpperCase();
  if (method !== 'HEAD' && method !== 'GET') throw new Error('method must be HEAD or GET');
  const timeoutMs = Number.parseInt(String(parsed.values.timeout ?? '10000'), 10);
  if (!Number.isFinite(timeoutMs) || timeoutMs < 100) throw new Error('timeout must be at least 100ms');
  return { file, method, timeoutMs, json: Boolean(parsed.values.json) };
}

export function summarizeResponse(url: string, status: number, headers: Headers): CacheRecord {
  const cacheControl = headers.get('cache-control');
  return {
    url,
    status,
    maxAge: parseMaxAge(cacheControl),
    etag: headers.get('etag'),
    lastModified: headers.get('last-modified'),
    cacheControl,
    error: null,
  };
}

export async function probeUrl(url: string, method: 'HEAD' | 'GET', timeoutMs: number): Promise<CacheRecord> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { method, redirect: 'follow', signal: controller.signal });
    return summarizeResponse(url, response.status, response.headers);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { url, status: null, maxAge: null, etag: null, lastModified: null, cacheControl: null, error: message };
  } finally {
    clearTimeout(timer);
  }
}

export async function probeAll(urls: string[], options: CliOptions): Promise<CacheRecord[]> {
  const records: CacheRecord[] = [];
  for (const url of urls) {
    records.push(await probeUrl(url, options.method, options.timeoutMs));
  }
  return records;
}

export function formatTable(records: CacheRecord[]): string {
  const lines = ['url\tstatus\tmax-age\tetag\tlast-modified'];
  for (const record of records) {
    if (record.error) {
      lines.push(`${record.url}\tERR\t-\t-\t${record.error}`);
      continue;
    }
    const maxAge = record.maxAge === null ? '-' : String(record.maxAge);
    const etag = record.etag ?? '-';
    const modified = record.lastModified ?? '-';
    lines.push(`${record.url}\t${record.status ?? '-'}\t${maxAge}\t${etag}\t${modified}`);
  }
  return lines.join('\n');
}

export async function main(argv: string[]): Promise<number> {
  try {
    const options = readCliOptions(argv);
    const text = await readFile(options.file, 'utf8');
    const urls = parseUrlList(text);
    if (urls.length === 0) {
      console.error('no urls found in input');
      return 2;
    }
    const records = await probeAll(urls, options);
    if (options.json) {
      console.log(JSON.stringify(records, null, 2));
    } else {
      console.log(formatTable(records));
    }
    return records.some((record) => record.error) ? 1 : 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(message);
    return 2;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}

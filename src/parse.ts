export type CacheRecord = {
  url: string;
  status: number | null;
  maxAge: number | null;
  etag: string | null;
  lastModified: string | null;
  cacheControl: string | null;
  error: string | null;
};

export function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  const quote = String.fromCharCode(34);
  let row: string[] = [];
  let cell = '';
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quoted) {
      if (char === quote && text[index + 1] === quote) {
        cell += quote;
        index += 1;
      } else if (char === quote) {
        quoted = false;
      } else {
        cell += char;
      }
      continue;
    }
    if (char === quote) {
      quoted = true;
    } else if (char === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (char === '\n') {
      row.push(cell.trim());
      if (row.some((value) => value.length > 0)) rows.push(row);
      row = [];
      cell = '';
    } else if (char !== '\r') {
      cell += char;
    }
  }

  row.push(cell.trim());
  if (row.some((value) => value.length > 0)) rows.push(row);
  return rows;
}

export function parseUrlList(text: string): string[] {
  const rows = parseCsvRows(text);
  if (rows.length === 0) return [];
  const first = rows[0][0]?.toLowerCase();
  const start = first === 'url' || first === 'urls' ? 1 : 0;
  const urls: string[] = [];
  for (let index = start; index < rows.length; index += 1) {
    const value = rows[index][0]?.trim();
    if (!value || value.startsWith('#')) continue;
    const lower = value.toLowerCase();
    if (!lower.startsWith('http://') && !lower.startsWith('https://')) continue;
    urls.push(value);
  }
  return urls;
}

export function parseMaxAge(cacheControl: string | null): number | null {
  if (!cacheControl) return null;
  const match = /(?:^|,)\s*max-age\s*=\s*(\d+)/i.exec(cacheControl);
  if (!match) return null;
  return Number.parseInt(match[1], 10);
}

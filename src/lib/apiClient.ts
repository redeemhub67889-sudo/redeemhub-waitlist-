export interface ApiResult<T = Record<string, unknown>> {
  available: boolean;
  ok: boolean;
  status: number;
  data: T | null;
}

/**
 * Fetches a backend API route and detects whether the Express Node backend is
 * actually serving JSON vs. a static host (GitHub Pages / Netlify / Vercel)
 * returning 404/405/HTML fallback.
 */
export async function fetchApiJson<T = Record<string, unknown>>(
  input: string,
  init?: RequestInit
): Promise<ApiResult<T>> {
  try {
    const res = await fetch(input, init);
    const contentType = (res.headers.get('content-type') || '').toLowerCase();

    if (!contentType.includes('application/json')) {
      return {
        available: false,
        ok: false,
        status: res.status,
        data: null,
      };
    }

    const data = (await res.json()) as T;
    return {
      available: true,
      ok: res.ok,
      status: res.status,
      data,
    };
  } catch {
    return {
      available: false,
      ok: false,
      status: 0,
      data: null,
    };
  }
}

export function buildCsvContent(
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>
): string {
  const escapeCell = (val: string | number | null | undefined): string => {
    const str = String(val ?? '');
    const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
    if (/[",\r\n]/.test(neutralized)) {
      return `"${neutralized.replace(/"/g, '""')}"`;
    }
    return neutralized;
  };

  return [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ].join('\r\n');
}

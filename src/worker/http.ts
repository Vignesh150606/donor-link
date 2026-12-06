export const JSON_HEADERS = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };

export function json(data: unknown, status = 200, extra: [string, string][] = []): Response {
  const h = new Headers(JSON_HEADERS);
  for (const [k, v] of extra) h.append(k, v);
  return new Response(JSON.stringify(data), { status, headers: h });
}

export const fail = (status: number, error: string, message: string): Response => json({ error, message }, status);

/** Writes need our custom header (a cross-site form cannot set it) and a same-origin Origin header if one is sent. */
export function csrfOk(req: Request): boolean {
  if (req.method === 'GET' || req.method === 'HEAD') return true;
  if (req.headers.get('X-DonorLink') !== '1') return false;
  const origin = req.headers.get('Origin');
  return origin === null || origin === new URL(req.url).origin;
}

export async function readJson(req: Request, maxBytes = 300_000): Promise<Record<string, unknown> | null> {
  const len = Number(req.headers.get('Content-Length') ?? '0');
  if (len > maxBytes) return null;
  try {
    const text = await req.text();
    if (text.length > maxBytes) return null;
    if (text.trim() === '') return {};
    const v = JSON.parse(text);
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** IST hour (0 to 23) of an instant. */
export const istHour = (now: Date): number => new Date(now.getTime() + 19_800_000).getUTCHours();

export function inQuietHours(now: Date, startHour: number, endHour: number): boolean {
  const h = istHour(now);
  return startHour > endHour ? h >= startHour || h < endHour : h >= startHour && h < endHour;
}

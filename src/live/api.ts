// The only place the browser talks to the Worker. Writes carry the header the server requires.
export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
  /** The live app is down or out of free quota: show the "busy" message and point to /demo. */
  get busy(): boolean { return this.status === 429 || this.status === 503 || this.status >= 500 || this.status === 0; }
}

export async function api<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      credentials: 'same-origin',
      headers: { 'X-DonorLink': '1', ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'network', 'Could not reach the server.');
  }
  // A static fallback page (HTML) means the API is not there at all.
  const isJson = res.headers.get('Content-Type')?.includes('json');
  if (!isJson && res.ok && res.headers.get('Content-Type')?.includes('csv')) return (await res.text()) as T;
  const data = isJson ? await res.json().catch(() => null) : null;
  if (!res.ok || !isJson) throw new ApiError(isJson ? res.status : 503, data?.error ?? 'error', data?.message ?? 'Something went wrong. Try again.');
  return data as T;
}

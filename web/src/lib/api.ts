export class ApiError extends Error { status: number; constructor(status: number, message: string) { super(message); this.status = status; } }
export async function api<T>(path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  let r: Response;
  try { r = await fetch(`/_api/${path}`, body === undefined ? { signal, credentials: 'same-origin' } : { method: 'POST', signal, credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); }
  catch (e) { if ((e as Error).name === 'AbortError') throw e; throw new ApiError(0, 'Tidak ada sambungan ke server.'); }
  const data = await r.json().catch(() => null) as (T & { error?: string }) | null;
  if (!r.ok || !data) throw new ApiError(r.status, data?.error ?? `Server menjawab ${r.status}.`);
  return data;
}

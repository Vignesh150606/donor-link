import { DEFAULT_CONTACT_CAP_HOURS, DEFAULT_INTERVALS, type Intervals } from '../domain';
import type { Db } from './db';
import type { Env } from './env';

export interface Settings {
  liveMode: boolean;
  intervals: Intervals;
  minWeightKg: number;
  areas: string[];
  lowStockThreshold: number;
  /** IST hours. Non-critical requests cannot be sent from quietStartHour to quietEndHour. */
  quietStartHour: number;
  quietEndHour: number;
  contactCapHours: number;
  adminContact: string;
  /** Most donors one send call may notify (Cloudflare free plan: 50 queries and 10 ms CPU per call). */
  sendChunk: number;
}

export const DEFAULT_SETTINGS: Settings = {
  liveMode: true,
  intervals: DEFAULT_INTERVALS,
  minWeightKg: 45,
  areas: ['Hostel A', 'Hostel B', 'Main block', 'Library block', 'Day scholar'],
  lowStockThreshold: 3,
  quietStartHour: 22,
  quietEndHour: 7,
  contactCapHours: DEFAULT_CONTACT_CAP_HOURS,
  adminContact: '',
  sendChunk: 10,
};

export const SEND_CHUNK_CEILING = 25;

const isInt = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi;

/** Validates a partial update. Returns the cleaned partial or an error message. */
export function cleanSettings(input: Record<string, unknown>): { ok: true; value: Partial<Settings> } | { ok: false; error: string } {
  const out: Partial<Settings> = {};
  for (const [k, v] of Object.entries(input)) {
    switch (k) {
      case 'liveMode': if (typeof v !== 'boolean') return { ok: false, error: 'liveMode must be true or false' }; out.liveMode = v; break;
      case 'minWeightKg': if (!isInt(v, 40, 80)) return { ok: false, error: 'Minimum weight must be 40 to 80 kg' }; out.minWeightKg = v; break;
      case 'lowStockThreshold': if (!isInt(v, 0, 100)) return { ok: false, error: 'Low-stock threshold must be 0 to 100' }; out.lowStockThreshold = v; break;
      case 'quietStartHour': if (!isInt(v, 0, 23)) return { ok: false, error: 'Quiet hours start must be 0 to 23' }; out.quietStartHour = v; break;
      case 'quietEndHour': if (!isInt(v, 0, 23)) return { ok: false, error: 'Quiet hours end must be 0 to 23' }; out.quietEndHour = v; break;
      case 'contactCapHours': if (!isInt(v, 1, 720)) return { ok: false, error: 'Contact cap must be 1 to 720 hours' }; out.contactCapHours = v; break;
      case 'sendChunk': if (!isInt(v, 1, SEND_CHUNK_CEILING)) return { ok: false, error: `Send chunk must be 1 to ${SEND_CHUNK_CEILING}` }; out.sendChunk = v; break;
      case 'adminContact': if (typeof v !== 'string' || v.length > 40) return { ok: false, error: 'Admin contact is too long' }; out.adminContact = v; break;
      case 'areas':
        if (!Array.isArray(v) || v.length > 30 || !v.every((a) => typeof a === 'string' && a.trim().length > 0 && a.length <= 40)) return { ok: false, error: 'Areas must be up to 30 names of at most 40 characters' };
        out.areas = v.map((a: string) => a.trim());
        break;
      case 'intervals': {
        const iv = v as Record<string, { months?: unknown; days?: unknown }> | null;
        const keys = ['male', 'female', 'unspecified'] as const;
        if (!iv || !keys.every((s) => iv[s] && isInt(iv[s]!.months, 1, 12) && isInt(iv[s]!.days, 30, 365))) return { ok: false, error: 'Intervals need months (1 to 12) and days (30 to 365) for male, female and unspecified' };
        out.intervals = { male: { months: iv.male!.months as number, days: iv.male!.days as number }, female: { months: iv.female!.months as number, days: iv.female!.days as number }, unspecified: { months: iv.unspecified!.months as number, days: iv.unspecified!.days as number } };
        break;
      }
      default: return { ok: false, error: `Unknown setting: ${k}` };
    }
  }
  return { ok: true, value: out };
}

export async function loadSettings(db: Db, env: Pick<Env, 'LIVE_MODE'>): Promise<Settings> {
  const { results } = await db.prepare('SELECT key, value FROM settings WHERE org_id = 1').all<{ key: string; value: string }>();
  const merged: Settings = { ...DEFAULT_SETTINGS, liveMode: env.LIVE_MODE !== 'off' };
  for (const r of results) {
    try { (merged as unknown as Record<string, unknown>)[r.key] = JSON.parse(r.value); } catch { /* ignore a corrupt row: the default stays */ }
  }
  return merged;
}

export async function saveSettings(db: Db, patch: Partial<Settings>): Promise<void> {
  const stmts = Object.entries(patch).map(([k, v]) =>
    db.prepare('INSERT INTO settings (org_id, key, value) VALUES (1, ?, ?) ON CONFLICT (org_id, key) DO UPDATE SET value = excluded.value').bind(k, JSON.stringify(v)));
  if (stmts.length > 0) await db.batch(stmts);
}

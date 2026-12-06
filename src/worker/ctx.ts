import type { Db } from './db';
import type { Env } from './env';
import type { Settings } from './settings';
import type { SessionUser, JwksSource } from './auth';
import type { NotificationSender } from './push';

export interface Deps {
  now: () => Date;
  jwks: JwksSource;
  /** One structured line per request (route, status, time; never bodies or identity). Defaults to console.log. */
  log?: (line: string) => void;
  /** Tests plug in a recorder. Production builds a Web Push sender from the VAPID keys. */
  sender?: NotificationSender | null;
}

export interface Ctx {
  req: Request;
  env: Env;
  db: Db;
  now: Date;
  /** IST calendar date of `now`. */
  today: string;
  settings: Settings;
  user: SessionUser;
  body: Record<string, unknown>;
  params: string[];
  url: URL;
  /** Null when push is not set up. Then everything still goes to the inbox. */
  sender: NotificationSender | null;
}

export async function audit(
  db: Db, now: Date, actor: number | null, action: string, targetType: string | null, targetId: string | number | null, detail: string | null,
): Promise<void> {
  await db.prepare('INSERT INTO audit_log (org_id, at, actor_user_id, action, target_type, target_id, detail) VALUES (1, ?, ?, ?, ?, ?, ?)')
    .bind(now.toISOString(), actor, action, targetType, targetId === null ? null : String(targetId), detail).run();
}

/** SQL placeholders for a list: "?,?,?". */
export const marks = (n: number): string => Array.from({ length: n }, () => '?').join(',');

export const isIntArray = (v: unknown, max: number): v is number[] =>
  Array.isArray(v) && v.length <= max && v.every((x) => Number.isInteger(x) && (x as number) > 0);

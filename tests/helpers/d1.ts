// A D1-shaped wrapper over node:sqlite so the real migrations and SQL run in unit tests.
import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import type { Db, Stmt } from '../../src/worker/db';

/** Cloudflare D1 free-plan limits, read 2026-12-06 (developers.cloudflare.com/d1/platform/limits): 100 bound values per statement; 50 queries per Worker call, and a batch counts as ONE query. */
export const MAX_BOUND_VALUES = 100;
export const MAX_QUERIES_PER_CALL = 50;
export interface QueryCounter { queries: number }

class Statement implements Stmt {
  private values: unknown[] = [];
  constructor(private db: DatabaseSync, private sql: string, private counter: QueryCounter, private inBatch = { on: false }) {}
  private count() {
    if (this.values.length > MAX_BOUND_VALUES) throw new Error(`D1 allows at most ${MAX_BOUND_VALUES} bound values; got ${this.values.length}`);
    if (!this.inBatch.on) this.counter.queries++;
  }
  bind(...values: unknown[]): Stmt {
    this.values = values;
    return this;
  }
  private args() { return this.values.map((v) => (v === undefined ? null : v)) as SQLInputValue[]; }
  async first<T>(): Promise<T | null> {
    this.count();
    return (this.db.prepare(this.sql).get(...this.args()) as T | undefined) ?? null;
  }
  async all<T>(): Promise<{ results: T[] }> {
    this.count();
    return { results: this.db.prepare(this.sql).all(...this.args()) as T[] };
  }
  async run() {
    this.count();
    const r = this.db.prepare(this.sql).run(...this.args());
    return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } };
  }
}

export function testDb(counter: QueryCounter = { queries: 0 }): Db {
  const inBatch = { on: false };
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  const dir = new URL('../../migrations/', import.meta.url);
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.sql')).sort()) db.exec(readFileSync(new URL(f, dir), 'utf8'));
  return {
    prepare: (sql) => new Statement(db, sql, counter, inBatch),
    async batch(statements) {
      counter.queries++;
      inBatch.on = true;
      db.exec('BEGIN');
      try {
        const out = [];
        for (const s of statements) out.push(await s.run());
        db.exec('COMMIT');
        inBatch.on = false;
        return out;
      } catch (e) {
        inBatch.on = false;
        db.exec('ROLLBACK');
        throw e;
      }
    },
  };
}

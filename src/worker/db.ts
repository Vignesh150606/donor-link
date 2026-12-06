// The small slice of Cloudflare D1 the Worker uses. Tests run the same SQL on node:sqlite.
// Storage sits behind this interface, so moving to another SQL database means writing one adapter.
export interface Stmt {
  bind(...values: unknown[]): Stmt;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<{ meta: { changes: number; last_row_id: number } }>;
}

export interface Db {
  prepare(sql: string): Stmt;
  /** All statements succeed or none do. */
  batch(statements: Stmt[]): Promise<unknown[]>;
}

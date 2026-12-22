/**
 * A stand-in for the Supabase client, as much as cloud sync uses: the `user_progress` table
 * (select/insert/update with eq filters) and the `progress` Storage bucket. Signed URLs are
 * served by a fake `fetch`. Use it with
 *   jest.mock('@/auth/supabase', () => require('./helpers/fakeCloud').supabaseModule);
 */
type Row = { user_id: string; revision: number; path: string | null; data: unknown; updated_at: string };

export const cloud = {
  rows: new Map<string, Row>(),
  files: new Map<string, Uint8Array>(),
  /** Called before each table update lands: lets a test slip in another device's upload. */
  beforeUpdate: null as null | (() => void),
  reset() {
    this.rows.clear();
    this.files.clear();
    this.beforeUpdate = null;
  },
};

function view(row: Row, cols: string): Record<string, unknown> {
  const all: Record<string, unknown> = { ...row, has_data: row.data !== null && row.data !== undefined };
  return Object.fromEntries(cols.split(',').map((c) => [c.trim(), all[c.trim()]]));
}

class Query implements PromiseLike<{ data: unknown; error: { message: string; code?: string } | null }> {
  private filters: [string, unknown][] = [];
  private cols: string | null = null;
  constructor(
    private op: 'select' | 'insert' | 'update',
    private payload?: Record<string, unknown>,
  ) {}
  select(cols: string) {
    this.cols = cols;
    return this;
  }
  eq(col: string, val: unknown) {
    this.filters.push([col, val]);
    return this;
  }
  private matches(row: Row): boolean {
    return this.filters.every(([c, v]) => (c === 'has_data' ? (row.data !== null && row.data !== undefined) === v : (row as never)[c] === v));
  }
  async maybeSingle() {
    const row = [...cloud.rows.values()].find((r) => this.matches(r));
    return { data: row ? view(row, this.cols ?? '*') : null, error: null };
  }
  private run() {
    if (this.op === 'insert') {
      const p = this.payload as Row;
      if (cloud.rows.has(p.user_id)) return { data: null, error: { message: 'duplicate key', code: '23505' } };
      cloud.rows.set(p.user_id, { ...p });
      return { data: null, error: null };
    }
    if (this.op === 'update') {
      cloud.beforeUpdate?.();
      const hit = [...cloud.rows.values()].filter((r) => this.matches(r));
      for (const r of hit) Object.assign(r, this.payload);
      return { data: hit.map((r) => view(r, this.cols ?? 'revision')), error: null };
    }
    return { data: [...cloud.rows.values()].filter((r) => this.matches(r)), error: null };
  }
  then<A, B>(ok?: ((v: ReturnType<Query['run']>) => A | PromiseLike<A>) | null, bad?: ((e: unknown) => B | PromiseLike<B>) | null) {
    return Promise.resolve(this.run()).then(ok, bad);
  }
}

const bucket = {
  async upload(path: string, bytes: Uint8Array, opts: { upsert?: boolean }) {
    if (cloud.files.has(path) && !opts.upsert) return { data: null, error: { message: 'exists' } };
    cloud.files.set(path, bytes);
    return { data: { path }, error: null };
  },
  async createSignedUrl(path: string) {
    if (!cloud.files.has(path)) return { data: null, error: { message: 'Object not found' } };
    return { data: { signedUrl: `https://fake.storage/${path}` }, error: null };
  },
  async remove(paths: string[]) {
    for (const p of paths) cloud.files.delete(p);
    return { data: [], error: null };
  },
  async list(prefix: string) {
    const names = [...cloud.files.keys()].filter((k) => k.startsWith(`${prefix}/`)).map((k) => ({ name: k.slice(prefix.length + 1) }));
    return { data: names, error: null };
  },
};

export const supabase = {
  from: () => ({
    select: (cols: string) => new Query('select').select(cols),
    insert: (row: Record<string, unknown>) => new Query('insert', row),
    update: (row: Record<string, unknown>) => new Query('update', row),
  }),
  storage: { from: () => bucket },
};

export const supabaseModule = { authConfigured: true, supabase };

/** Serve signed URLs from `cloud.files`. */
export function installFakeFetch(): void {
  (globalThis as { fetch: unknown }).fetch = async (url: string) => {
    const file = cloud.files.get(url.replace('https://fake.storage/', ''));
    if (!file) return { ok: false, status: 404 };
    return { ok: true, status: 200, arrayBuffer: async () => file.slice().buffer };
  };
}

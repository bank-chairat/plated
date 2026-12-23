// A small pretend database: the same calls as Supabase, answered from plain arrays in memory. Nothing is saved or sent.
import { tables, ME } from '../data.js';
const one = { recipes: 'recipe_id', profiles: 'user_id', clubs: 'club_id', club_threads: 'thread_id', reviews: 'review_id', recipe_cooks: 'cook_id' };
const same = (a, b) => a === b || (a != null && b != null && String(a) === String(b));
const rowsOf = (t) => (tables[t] ??= []);
let n = 0; export const uid = () => `row-${++n}-${Math.random().toString(36).slice(2, 8)}`;
// split "a, b:c!fk(d, e(f))" at the top level
const parts = (s) => { const out = []; let d = 0, cur = ''; for (const c of s) { if (c === '(') d++; if (c === ')') d--; if (c === ',' && !d) { out.push(cur.trim()); cur = ''; } else cur += c; } if (cur.trim()) out.push(cur.trim()); return out; };
const shape = (row, cols) => {
  const out = {};
  for (const p of parts(cols || '*')) {
    if (p === '*') { Object.assign(out, row); continue; }
    const m = p.match(/^(?:(\w+)\s*:\s*)?(\w+)((?:!\w+)*)\s*\(([\s\S]*)\)$/);
    if (!m) { const [as, key] = p.includes(':') ? p.split(':').map((x) => x.trim()) : [p, p]; out[as] = row[key] ?? null; continue; }
    const [, alias, table, hint, inner] = m, fk = hint.match(/_(user_id|invited_by|actor_id|co_owner_id|created_by)_fkey/)?.[1] || one[table];
    if (fk && fk in row) { const r = rowsOf(table).find((x) => same(x.id, row[fk])); out[alias || table] = r ? shape(r, inner) : null; }
    else { const kids = rowsOf(table).filter((x) => Object.values(x).some((v) => same(v, row.id)) && x.id !== row.id); out[alias || table] = inner.trim() === 'count' ? [{ count: kids.length }] : kids.map((r) => shape(r, inner)); }
  }
  return out;
};
class Query {
  constructor(t) { this.t = t; this.f = []; this.o = []; this.op = 'select'; this.cols = '*'; }
  select(c = '*', opt = {}) { this.cols = c; this.opt = opt; this.back = true; return this; }
  insert(v) { this.op = 'insert'; this.v = v; return this; }
  upsert(v) { this.op = 'upsert'; this.v = v; return this; }
  update(v) { this.op = 'update'; this.v = v; return this; }
  delete() { this.op = 'delete'; return this; }
  w(fn) { this.f.push(fn); return this; }
  eq(k, v) { return this.w((r) => same(r[k], v)); } neq(k, v) { return this.w((r) => !same(r[k], v)); }
  in(k, v) { return this.w((r) => v.some((x) => same(x, r[k]))); } is(k, v) { return this.w((r) => (r[k] ?? null) === v); }
  gt(k, v) { return this.w((r) => r[k] > v); } gte(k, v) { return this.w((r) => r[k] >= v); } lt(k, v) { return this.w((r) => r[k] < v); } lte(k, v) { return this.w((r) => r[k] <= v); }
  ilike(k, v) { const s = v.replace(/%/g, '').toLowerCase(); return this.w((r) => String(r[k] ?? '').toLowerCase().includes(s)); } like(k, v) { return this.ilike(k, v); }
  contains(k, v) { return this.w((r) => [].concat(v).every((x) => (r[k] || []).includes(x))); } overlaps(k, v) { return this.w((r) => v.some((x) => (r[k] || []).includes(x))); }
  not(k, op, v) { return this.w((r) => (op === 'is' ? (r[k] ?? null) !== v : !same(r[k], v))); }
  or(s) { const tests = parts(s).map((p) => { const [, k, op, v] = p.match(/^(\w+)\.(\w+)\.([\s\S]*)$/) || []; return (r) => op === 'eq' ? same(r[k], v) : op === 'in' ? v.slice(1, -1).split(',').includes(String(r[k])) : op === 'ilike' ? String(r[k] ?? '').toLowerCase().includes(v.replace(/[%*]/g, '').toLowerCase()) : false; }); return this.w((r) => tests.some((t) => t(r))); }
  match(o) { Object.entries(o).forEach(([k, v]) => this.eq(k, v)); return this; }
  order(k, { ascending = true } = {}) { this.o.push([k, ascending ? 1 : -1]); return this; }
  limit(x) { this.n = x; return this; } range(a, b) { this.a = a; this.n = b - a + 1; return this; }
  single() { this.s = 1; return this; } maybeSingle() { this.s = 2; return this; } abortSignal() { return this; } returns() { return this; }
  run() {
    const all = rowsOf(this.t), hit = (r) => this.f.every((t) => t(r)); let rows;
    if (this.op === 'select') rows = all.filter(hit);
    else if (this.op === 'delete') { rows = all.filter(hit); tables[this.t] = all.filter((r) => !hit(r)); }
    else if (this.op === 'update') { rows = all.filter(hit); rows.forEach((r) => Object.assign(r, this.v)); }
    else rows = [].concat(this.v).map((v) => {
      const keys = Object.keys(v).filter((k) => /_id$/.test(k)), old = this.op === 'upsert' && all.find((r) => (v.id ? same(r.id, v.id) : keys.length && keys.every((k) => same(r[k], v[k]))));
      if (old) return Object.assign(old, v);
      const row = { id: uid(), created_at: new Date().toISOString(), ...v }; all.push(row); return row;
    });
    const count = rows.length;
    rows = [...rows]; for (const [k, d] of [...this.o].reverse()) rows.sort((x, y) => ((x[k] ?? '') > (y[k] ?? '') ? d : (x[k] ?? '') < (y[k] ?? '') ? -d : 0));
    if (this.n != null) rows = rows.slice(this.a || 0, (this.a || 0) + this.n);
    if (this.opt?.head) return { data: null, count, error: null };
    if (this.op !== 'select' && !this.back) return { data: null, error: null };
    const data = structuredClone(rows.map((r) => shape(r, this.cols)));
    return { data: this.s ? data[0] ?? null : data, count, error: this.s === 1 && !data.length ? { message: 'No rows', code: 'PGRST116' } : null };
  }
  then(ok, no) { return new Promise((r) => setTimeout(() => r(this.run()), 40)).then(ok, no); }
}
const has = (t, id) => rowsOf(t).some((r) => r.recipe_id === id && r.user_id === ME), me = () => rowsOf('profiles').find((p) => p.id === ME);
const add = (t, row) => rowsOf(t).unshift({ id: uid(), user_id: ME, created_at: new Date().toISOString(), ...row });
const calls = {
  save_recipe: ({ p_recipe_id: id }) => { const old = has('saved_recipes', id); if (!old) { add('saved_recipes', { recipe_id: id, pinned: false }); me().daily_saves_used++; me().saves_reset_at ??= new Date().toISOString(); } return { success: true, already_saved: old }; },
  unlock_recipe: ({ p_recipe_id: id }) => { const old = has('unlocked_recipes', id); if (!old) { add('unlocked_recipes', { recipe_id: id }); me().daily_unlocks_used++; me().unlocks_reset_at ??= new Date().toISOString(); } return { success: true, already_unlocked: old }; },
  log_recipe_cooked: ({ p_recipe_id: id, p_photo_urls: photo_urls, p_note: note }) => { const row = { id: `cook-${tables.recipe_cooks.length}`, user_id: ME, recipe_id: id, photo_urls: photo_urls || [], note, created_at: new Date().toISOString() }; tables.recipe_cooks.unshift(row); const all = tables.recipe_cooks.filter((r) => r.recipe_id === id); return { success: true, id: row.id, times_cooked: all.filter((r) => r.user_id === ME).length, total_cooks: all.length }; },
};
const channel = { on: () => channel, subscribe: () => channel, unsubscribe() {} };
const photos = {}; // picked photos stay in this tab
const client = {
  from: (t) => new Query(t),
  rpc: (name, args) => Promise.resolve({ data: calls[name]?.(args || {}) ?? { success: true }, error: null }),
  auth: { getUser: async () => ({ data: { user: { id: ME, email: 'sample@example.com', user_metadata: {}, app_metadata: {} } }, error: null }), getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }), resetPasswordForEmail: async () => ({ data: {}, error: null }), signOut: async () => ({ error: null }) },
  channel: () => channel, removeChannel() {},
  storage: { from: () => ({ upload: async (path, file) => { photos[path] = URL.createObjectURL(file); return { data: { path }, error: null }; }, getPublicUrl: (p) => ({ data: { publicUrl: photos[p] ? photos[p] + '#' : p } }), remove: async () => ({ error: null }) }) },
};
export const createClient = () => client, createAdminClient = () => client, createBrowserClient = () => client;

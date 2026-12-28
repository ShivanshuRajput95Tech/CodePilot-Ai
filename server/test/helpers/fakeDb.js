// Minimal in-memory Supabase-like client for offline API integration tests.
export function createFakeDb() {
  const tables = {
    reviews: [],
    review_findings: [],
    projects: [],
    project_files: [],
    review_file_metrics: [],
    review_comments: [],
    profiles: []
  };
  let counter = 1;
  const uuid = () => `00000000-0000-4000-8000-${String(counter++).padStart(12, '0')}`;

  function makeQuery(table, operation, payload) {
    const state = { filters: [], orderBy: null, limitValue: null, single: false, head: false, count: false, op: operation };
    let resultData = null;

    const apply = (rows) => {
      let out = [...rows];
      for (const f of state.filters) {
        if (f.type === 'eq') out = out.filter((r) => r[f.key] === f.value);
        else if (f.type === 'lt') out = out.filter((r) => r[f.key] < f.value);
        else if (f.type === 'gte') out = out.filter((r) => r[f.key] >= f.value);
        else if (f.type === 'in') out = out.filter((r) => f.value.includes(r[f.key]));
        else if (f.type === 'or') out = out.filter((r) => f.clauses.some(([key, term]) => String(r[key] || '').toLowerCase().includes(term)));
      }
      if (state.orderBy) out.sort((a, b) => String(a[state.orderBy.key]).localeCompare(String(b[state.orderBy.key])) * (state.orderBy.asc ? 1 : -1));
      if (state.limitValue) out = out.slice(0, state.limitValue);
      return state.single ? out[0] || null : out;
    };

    const promise = Promise.resolve().then(() => {
      const rows = tables[table] || [];
      if (operation === 'insert') {
        const items = Array.isArray(payload) ? payload : [payload];
        const inserted = items.map((item) => ({ id: uuid(), created_at: new Date().toISOString(), ...item }));
        tables[table].push(...inserted);
        resultData = state.single ? inserted[0] : inserted;
      } else if (operation === 'upsert') {
        const items = Array.isArray(payload) ? payload : [payload];
        for (const item of items) {
          const idx = tables[table].findIndex((r) => r.file_name === item.file_name && r.project_id === item.project_id);
          if (idx >= 0) tables[table][idx] = { ...tables[table][idx], ...item };
          else tables[table].push({ id: uuid(), created_at: new Date().toISOString(), ...item });
        }
        resultData = tables[table];
      } else if (operation === 'update') {
        const matched = apply(rows);
        const targets = Array.isArray(matched) ? matched : (matched ? [matched] : []);
        for (const row of targets) Object.assign(row, payload);
        resultData = state.single ? targets[0] || null : targets;
      } else if (operation === 'delete') {
        const matched = apply(rows);
        const targets = Array.isArray(matched) ? matched : (matched ? [matched] : []);
        tables[table] = tables[table].filter((r) => !targets.includes(r));
        resultData = state.single ? targets[0] || null : targets;
      } else {
        resultData = apply(rows);
      }
      return { data: state.head ? null : resultData, count: state.head ? (state.count ? resultData.length : null) : null, error: null };
    });

    promise._state = state;
    promise.select = () => promise;
    promise.eq = (key, value) => { state.filters.push({ type: 'eq', key, value }); return promise; };
    promise.lt = (key, value) => { state.filters.push({ type: 'lt', key, value }); return promise; };
    promise.gte = (key, value) => { state.filters.push({ type: 'gte', key, value }); return promise; };
    promise.in = (key, value) => { state.filters.push({ type: 'in', key, value }); return promise; };
    promise.or = (expr) => {
      const clauses = expr.split(',').map((part) => {
        const [key, pattern] = part.split('.ilike.%');
        return [key.trim(), String(pattern || '').replace(/%$/, '').toLowerCase()];
      });
      state.filters.push({ type: 'or', clauses });
      return promise;
    };
    promise.order = (key, { ascending = true } = {}) => { state.orderBy = { key, asc: ascending }; return promise; };
    promise.limit = (n) => { state.limitValue = n; return promise; };
    promise.single = () => { state.single = true; return promise; };
    return promise;
  }

  return {
    tables,
    from: (table) => ({
      select: (_cols, options) => {
        const q = makeQuery(table, 'select');
        if (options?.count) q._state.count = true;
        if (options?.head) q._state.head = true;
        return q;
      },
      insert: (payload) => makeQuery(table, 'insert', payload),
      upsert: (payload) => makeQuery(table, 'upsert', payload),
      update: (payload) => makeQuery(table, 'update', payload),
      delete: () => makeQuery(table, 'delete')
    }),
    auth: { admin: { deleteUser: async () => ({ error: null }) } }
  };
}

export function createFakeAuth(userId = '11111111-1111-4111-8111-111111111111') {
  return {
    auth: {
      getUser: async (token) => token === 'valid-token'
        ? { data: { user: { id: userId, email: 'dev@example.com', user_metadata: { full_name: 'Dev' } } }, error: null }
        : { data: null, error: new Error('Invalid token') }
    }
  };
}

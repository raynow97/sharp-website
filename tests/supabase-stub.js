/* In-memory stand-in for supabase-js. The "server" lives in localStorage so it survives a reload.
   Tests reach it through window.server. */
(() => {
  const PK = {
    profiles: ["id"],
    progress: ["user_id", "item_id"],
    days: ["user_id", "day"],
    cards: ["user_id", "id"],
  };
  const db = JSON.parse(
    localStorage.getItem("stub-db") || '{"profiles":[],"progress":[],"days":[],"cards":[]}',
  );
  const server = (window.server = { db, lag: 0, down: false, codes: {} });
  const keep = () => localStorage.setItem("stub-db", JSON.stringify(db));
  const wait = () => new Promise((ok) => setTimeout(ok, server.lag));
  const DOWN = { data: null, error: { message: "network" } };

  const from = (table) => ({
    select() {
      const filters = [];
      let range = [0, 999];
      const rows = () => db[table].filter((r) => filters.every((f) => f(r)));
      const q = {
        eq: (k, v) => (filters.push((r) => r[k] === v), q),
        order: () => q,
        range: (a, b) => ((range = [a, Math.min(b, a + 999)]), q),
        maybeSingle: async () => (server.down ? DOWN : { data: rows()[0] || null, error: null }),
        then: (ok, no) =>
          Promise.resolve(
            server.down ? DOWN : { data: rows().slice(range[0], range[1] + 1), error: null },
          ).then(ok, no),
      };
      return q;
    },
    async upsert(rows) {
      const copy = structuredClone([].concat(rows));
      await wait();
      if (server.down) {
        return DOWN;
      }
      for (const r of copy) {
        const i = db[table].findIndex((x) => PK[table].every((k) => x[k] === r[k]));
        i < 0 ? db[table].push(r) : (db[table][i] = { ...db[table][i], ...r });
      }
      keep();
      return { error: null };
    },
    update: (values) => ({
      async eq(k, v) {
        const copy = structuredClone(values);
        await wait();
        if (server.down) {
          return DOWN;
        }
        db[table].filter((r) => r[k] === v).forEach((r) => Object.assign(r, copy));
        keep();
        return { error: null };
      },
    }),
  });

  let user = JSON.parse(localStorage.getItem("stub-user") || "null");
  let callback = () => {};
  const setUser = (u) => {
    user = u;
    u ? localStorage.setItem("stub-user", JSON.stringify(u)) : localStorage.removeItem("stub-user");
    if (u && !db.profiles.some((p) => p.id === u.id)) {
      db.profiles.push({ id: u.id, name: "", social: "", settings: {}, plan: "free", licence: "" });
      keep();
    }
    callback(u ? "SIGNED_IN" : "SIGNED_OUT", u ? { user: u } : null);
  };
  window.supabase = {
    createClient: () => ({
      from,
      auth: {
        async getSession() {
          if (localStorage.getItem("stub-offline")) {
            server.down = true;
            return { data: { session: null }, error: { name: "AuthRetryableFetchError" } };
          }
          return { data: { session: user ? { user } : null }, error: null };
        },
        onAuthStateChange: (fn) => (callback = fn),
        signInWithOtp: async ({ email }) => ({
          error: email.endsWith("@mailinator.com")
            ? { status: 403, message: "email_domain_not_allowed" }
            : null,
        }),
        verifyOtp: async ({ email }) => (
          setUser({ id: `uid-${email.split("@")[0]}`, email }),
          { error: null }
        ),
        signOut: async () => (setUser(null), { error: null }),
      },
      rpc: async (name, { p_code }) => {
        const found =
          server.codes[p_code] || (p_code === "GOOD-CODE-22" && { ok: true, name: "ABC Classes" });
        if (found && found.ok) {
          Object.assign(
            db.profiles.find((p) => p.id === user.id),
            { plan: "pro", plan_until: found.until || null, licence: found.name },
          );
          keep();
        }
        return { data: found || { ok: false, reason: "unknown" }, error: null };
      },
      functions: { invoke: async () => ({ data: { ok: true }, error: null }) },
    }),
  };
})();

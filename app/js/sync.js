/* Accounts and sync (Supabase). The device record is always written first; this file copies it to the
   server and back. For each item the newest change wins. */
import { day } from "./activity.js";
import { buildBooks } from "./books.js";
import { config, ONLINE } from "./config.js";
import { closeAccount, lastUser, openAccount, saveNow, state } from "./state.js";
import { setTheme } from "./theme.js";
import { loadScript, now } from "./util.js";

const PAGE = 1000; // the most rows Supabase returns in one request
const PUSH_BATCH = 200;
const START_TIMEOUT = 4000; // with no internet, Supabase retries for up to 30 seconds

export let client = null;
export let user = null;
let onUserChange = () => {};

export async function initAuth(changed) {
  onUserChange = changed;
  if (!ONLINE) {
    return;
  }
  if (!window.supabase) {
    await loadScript(new URL("../../vendor/supabase.js", import.meta.url).href);
  }
  client = window.supabase.createClient(config.SUPABASE_URL, config.SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  });
  const known = lastUser();
  const waited = known && new Promise((ok) => setTimeout(ok, START_TIMEOUT, { late: true }));
  const res = await Promise.race([client.auth.getSession(), waited].filter(Boolean));
  const session = res.data && res.data.session;
  if (session) {
    enter(session.user).then(onUserChange);
  } else if (known && (res.late || res.error)) {
    enter(known); // no internet: open the last account from this device
  }
  // Supabase must not be called from inside this callback, so the work starts after it returns.
  client.auth.onAuthStateChange((event, s) => setTimeout(authChanged, 0, event, s));
}

function authChanged(event, session) {
  if (session && session.user) {
    if (!user || user.id !== session.user.id) {
      enter(session.user).then(onUserChange);
      onUserChange();
    }
  } else if (event === "SIGNED_OUT" && user) {
    leave();
    onUserChange();
  }
}

function enter(u) {
  user = u;
  openAccount(u.id, u.email || "");
  setTheme();
  buildBooks();
  return pull();
}

function leave(options) {
  user = null;
  closeAccount(options);
  buildBooks();
}

/** Ends the session on this device only. With no internet Supabase keeps the saved session, and the next
    start would sign the same person in again, so then it is removed here. */
async function endSession() {
  const late = new Promise((ok) => setTimeout(ok, START_TIMEOUT, { error: "late" }));
  const { error } = await Promise.race([client.auth.signOut({ scope: "local" }), late]);
  if (error) {
    localStorage.removeItem(client.auth.storageKey);
  }
}

export async function signOut() {
  await push();
  leave();
  await endSession();
}

/** Returns false if the server refused. */
export async function deleteAccount() {
  const { error } = await client.functions.invoke("delete-account", { body: {} });
  if (error) {
    return false;
  }
  leave({ forget: true });
  await endSession();
  return true;
}

/* ---------- pull ---------- */
async function readAll(table, uid, sortKey) {
  const rows = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await client
      .from(table)
      .select("*")
      .eq("user_id", uid)
      .order(sortKey)
      .range(from, from + PAGE - 1);
    if (error) {
      throw error;
    }
    rows.push(...data);
    if (data.length < PAGE) {
      return rows;
    }
  }
}

export async function pull() {
  if (!client || !user) {
    return;
  }
  const uid = user.id;
  try {
    const [profile, progress, days, cards] = await Promise.all([
      client.from("profiles").select("*").eq("id", uid).maybeSingle(),
      readAll("progress", uid, "item_id"),
      readAll("days", uid, "day"),
      readAll("cards", uid, "id"),
    ]);
    if (!user || user.id !== uid) {
      return; // the account changed while we waited
    }
    if (profile.data) {
      mergeProfile(profile.data);
    }
    const newer = (mine, at) => !mine || (mine.at || 0) < at;
    for (const r of progress) {
      const at = Date.parse(r.updated_at) || 0;
      if (newer(state.progress[r.item_id], at)) {
        state.progress[r.item_id] = { p: r.pos, n: r.total, at };
        delete state.dirty.p[r.item_id];
      }
    }
    for (const r of days) {
      const mine = day(r.day);
      mine.s = Math.max(mine.s, r.secs);
      mine.w = Math.max(mine.w, r.words);
      mine.c = Math.max(mine.c, r.cards);
    }
    for (const r of cards) {
      const at = Date.parse(r.updated_at) || 0;
      if (newer(state.cards[r.id], at)) {
        const { id, deck, src, q, a, due, ivl, reps } = r;
        state.cards[id] = { id, deck, src, q, a, due, ivl, reps, del: r.deleted, at };
        delete state.dirty.c[id];
      }
    }
    saveNow();
    await push();
  } catch (e) {
    console.warn("pull", e);
  }
}

function mergeProfile(p) {
  state.profile.plan = p.plan || "free";
  state.profile.paid_at = p.paid_at || null;
  state.profile.plan_until = p.plan_until || null;
  state.profile.licence = p.licence || "";
  if (state.dirty.prof) {
    return;
  }
  state.profile.name = p.name || "";
  state.profile.social = p.social || "";
  if (p.settings && typeof p.settings === "object") {
    Object.assign(state.settings, p.settings);
  }
  setTheme();
}

/* ---------- push ---------- */
let syncTimer = null;
let pushing = null;

export function queueSync(delay = 3000) {
  if (client && user) {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(push, delay);
  }
}

/** Sends unsent changes. Calls that overlap share one run, then a second run picks up what changed meanwhile. */
export function push() {
  if (!client || !user) {
    return Promise.resolve();
  }
  pushing = (pushing || Promise.resolve()).then(pushOnce);
  return pushing;
}

async function pushOnce() {
  if (!user) {
    return;
  }
  const uid = user.id;
  const s = state;
  const iso = (at) => new Date(at || now()).toISOString();
  const results = await Promise.all([
    pushProfile(s, uid),
    pushRows("progress", s.progress, s.dirty.p, (x, id) => ({
      user_id: uid,
      item_id: id,
      pos: x.p | 0,
      total: x.n | 0,
      updated_at: iso(x.at),
    })),
    pushRows("days", s.days, s.dirty.d, (x, id) => ({
      user_id: uid,
      day: id,
      secs: Math.round(x.s),
      words: x.w | 0,
      cards: x.c | 0,
    })),
    pushRows("cards", s.cards, s.dirty.c, (x) => ({
      user_id: uid,
      id: x.id,
      deck: x.deck,
      src: x.src || "",
      q: x.q,
      a: x.a,
      due: x.due,
      ivl: x.ivl | 0,
      reps: x.reps | 0,
      deleted: !!x.del,
      updated_at: iso(x.at),
    })),
  ]);
  if (s === state) {
    saveNow();
    if (results.includes(false)) {
      queueSync(30000);
    }
  }
}

async function pushProfile(s, uid) {
  if (!s.dirty.prof) {
    return true;
  }
  const build = () => ({
    name: s.profile.name.slice(0, 80),
    social: s.profile.social.slice(0, 200),
    settings: s.settings,
  });
  const row = structuredClone(build());
  try {
    const { error } = await client.from("profiles").update(row).eq("id", uid);
    if (error) {
      throw error;
    }
  } catch (e) {
    console.warn("push profile", e);
    return false;
  }
  if (JSON.stringify(row) === JSON.stringify(build())) {
    s.dirty.prof = false;
  }
  return true;
}

/** An item stays marked as unsent if it changed again while the request was on its way. */
async function pushRows(table, items, dirty, toRow) {
  const ids = Object.keys(dirty);
  for (let i = 0; i < ids.length; i += PUSH_BATCH) {
    const batch = ids.slice(i, i + PUSH_BATCH);
    const sent = batch.filter((id) => items[id]).map((id) => ({ id, at: items[id].at }));
    try {
      const { error } = sent.length
        ? await client.from(table).upsert(sent.map(({ id }) => toRow(items[id], id)))
        : {};
      if (error) {
        throw error;
      }
    } catch (e) {
      console.warn("push", table, e);
      return false;
    }
    sent.forEach(({ id, at }) => items[id].at === at && delete dirty[id]);
    batch.forEach((id) => items[id] || delete dirty[id]);
  }
  return true;
}

document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    saveNow();
    push();
  } else {
    pull();
  }
});
window.addEventListener("online", () => pull());

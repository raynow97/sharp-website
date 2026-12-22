/* What the app knows about the reader, kept in localStorage. Each account has its own record,
   so two students who share a device never see each other's progress. */
const GUEST_KEY = "sharp-app-v1"; // also the only key before accounts had their own records
const LAST_USER_KEY = "sharp-last-user";
const accountKey = (uid) => `${GUEST_KEY}:${uid}`;

const defaults = () => ({
  v: 1,
  profile: { name: "", social: "", plan: "free", email: "" },
  settings: { theme: "system", wpm: 300, chunk: 1, goal: 20, font: "M", view: "word" },
  progress: {}, // item id -> { p: word position, n: total words, at }
  days: {}, // "2026-12-31" -> { s: seconds, w: words, c: cards, at }
  cards: {},
  uploads: [], // newest first; the text itself is in IndexedDB
  last: "", // last item opened
  dirty: { p: {}, d: {}, c: {}, prof: false }, // changes not yet sent to the server
});

const isObject = (x) => !!x && typeof x === "object" && !Array.isArray(x);

function readRecord(key) {
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(key));
  } catch (e) {
    // unreadable record: start again from the defaults
  }
  const out = defaults();
  if (!isObject(saved)) {
    return out;
  }
  for (const [k, fallback] of Object.entries(out)) {
    if (Array.isArray(fallback)) {
      out[k] = Array.isArray(saved[k]) ? saved[k] : fallback;
    } else if (isObject(fallback)) {
      out[k] = isObject(saved[k]) ? { ...fallback, ...saved[k] } : fallback;
    } else if (typeof saved[k] === typeof fallback) {
      out[k] = saved[k];
    }
  }
  return out;
}

let key = GUEST_KEY;
let saveTimer = null;
export let state = readRecord(key);

export function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 250);
}

export function saveNow() {
  clearTimeout(saveTimer);
  try {
    localStorage.setItem(key, JSON.stringify(state));
  } catch (e) {
    console.warn("save", e);
  }
}

/** Switches to the record of the signed-in account. */
export function openAccount(uid, email) {
  const next = accountKey(uid);
  if (key !== next) {
    if (key !== GUEST_KEY) {
      saveNow();
    }
    clearTimeout(saveTimer);
    const theme = state.settings.theme;
    if (localStorage.getItem(next)) {
      state = readRecord(next);
    } else {
      // First run after the update: the old shared record moves to the account it belongs to.
      const old = readRecord(GUEST_KEY);
      state = old.profile.email === email ? old : defaults();
      state.settings.theme = theme;
    }
    localStorage.removeItem(GUEST_KEY);
    key = next;
  }
  state.profile.email = email;
  localStorage.setItem(LAST_USER_KEY, JSON.stringify({ id: uid, email }));
  saveNow();
}

/** Leaves the account. Its record stays on the device for the next sign-in, unless `forget` is set. */
export function closeAccount({ forget = false } = {}) {
  const theme = state.settings.theme;
  if (forget) {
    clearTimeout(saveTimer);
    localStorage.removeItem(key);
  } else {
    saveNow();
  }
  localStorage.removeItem(LAST_USER_KEY);
  key = GUEST_KEY;
  state = defaults();
  state.settings.theme = theme;
  saveNow();
}

/** The account that was open last, used to start with no internet. */
export function lastUser() {
  try {
    const u = JSON.parse(localStorage.getItem(LAST_USER_KEY));
    return u && u.id ? u : null;
  } catch (e) {
    return null;
  }
}

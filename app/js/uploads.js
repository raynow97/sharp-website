/* The reader's own files. The text stays on this device, in IndexedDB, because it can be large. */
import { buildBooks, isPaid } from "./books.js";
import { FREE } from "./config.js";
import { liveCards } from "./flashcards.js";
import { saveNow, state } from "./state.js";
import { queueSync } from "./sync.js";
import { goUnlock, toast } from "./ui.js";
import { now, randomId } from "./util.js";

const PART_WORDS = 3000;

const uploadStore = {
  db: null,
  open() {
    return (
      this.db ||
      (this.db = new Promise((ok, no) => {
        const r = indexedDB.open("sharp", 1);
        r.onupgradeneeded = () => r.result.createObjectStore("up");
        r.onsuccess = () => ok(r.result);
        r.onerror = () => no(r.error);
      }))
    );
  },
  async op(mode, fn) {
    const db = await this.open();
    return new Promise((ok, no) => {
      const t = db.transaction("up", mode);
      const st = t.objectStore("up");
      const r = fn(st);
      t.oncomplete = () => ok(r && r.result);
      t.onerror = () => no(t.error);
    });
  },
  get(k) {
    return this.op("readonly", (s) => s.get(k));
  },
  put(k, v) {
    return this.op("readwrite", (s) => s.put(v, k));
  },
  del(k) {
    return this.op("readwrite", (s) => s.delete(k));
  },
};

/** Cuts sections into parts of a readable length: [{ t: title, s: first word, w: words }]. */
export function toParts(sections) {
  const parts = [];
  let start = 0;
  for (const { t, x } of sections) {
    const words = x.split(" ").length;
    const count = Math.max(1, Math.round(words / PART_WORDS));
    const size = Math.ceil(words / count);
    for (let k = 0; k < count; k++) {
      const name = (t || `Part ${parts.length + 1}`).slice(0, 80);
      const w = Math.min(size, words - k * size);
      parts.push({ t: count > 1 && t ? `${name} (${k + 1} of ${count})` : name, s: start + k * size, w });
    }
    start += words;
  }
  return parts;
}

/** Uploads saved before chapters existed have no `parts`: they keep their even 3,000-word split. */
export function uploadParts(u) {
  if (Array.isArray(u.parts) && u.parts.length) {
    return u.parts.length === 1 ? [{ ...u.parts[0], t: u.t }] : u.parts;
  }
  const count = Math.max(1, Math.ceil(u.w / PART_WORDS));
  return Array.from({ length: count }, (_, k) => ({
    t: count > 1 ? `Part ${k + 1}` : u.t,
    s: k * PART_WORDS,
    w: Math.min(PART_WORDS, u.w - k * PART_WORDS),
  }));
}

export async function uploadChapter(id, k) {
  const text = await uploadStore.get(id);
  const upload = state.uploads.find((u) => u.id === id);
  const part = upload && uploadParts(upload)[k];
  if (typeof text !== "string" || !part) {
    throw new Error("missing");
  }
  return {
    t: part.t,
    x: text
      .split(/\s+/)
      .slice(part.s, part.s + part.w)
      .join(" "),
  };
}

/** Saves a file to the library and opens it. Returns an error message, or "" when done. */
export async function addUpload(title, sections) {
  if (!isPaid() && state.uploads.length >= FREE.uploads) {
    goUnlock(`Your plan keeps ${FREE.uploads} upload. Remove it to add another.`);
    return "";
  }
  const id = randomId();
  const t = title.slice(0, 80);
  const text = sections.map((s) => s.x).join(" ");
  try {
    await uploadStore.put(id, text);
  } catch (e) {
    return "Could not save on this device. Storage may be full.";
  }
  state.uploads.unshift({ id, t, w: text.split(" ").length, parts: toParts(sections), at: now() });
  buildBooks();
  saveNow();
  toast(`Added: ${t.slice(0, 40)}`);
  location.hash = `#book/up-${id}`;
  return "";
}

/** Deletes the text of these uploads from the device. The account they belong to is gone. */
export const forgetUploads = (ids) => Promise.all(ids.map((id) => uploadStore.del(id).catch(() => {})));

/** Removes an upload with its progress and flashcards. */
export async function removeUpload(book) {
  const { id } = state.uploads[book.k];
  await uploadStore.del(id).catch(() => {});
  state.uploads = state.uploads.filter((u) => u.id !== id);
  for (const c of book.ch) {
    if (state.progress[c.id]) {
      state.progress[c.id] = { p: 0, n: 0, at: now() };
      state.dirty.p[c.id] = 1;
    }
  }
  for (const c of liveCards()) {
    if (c.deck === book.id) {
      Object.assign(c, { del: true, at: now() });
      state.dirty.c[c.id] = 1;
    }
  }
  if (state.last.startsWith(`up:${id}`)) {
    state.last = "";
  }
  buildBooks();
  saveNow();
  queueSync();
}

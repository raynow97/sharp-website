// Keeps the free Supabase project awake. Supabase pauses a free project after a week with little use.
// The crons in vercel.json call this a few times a day. It reads with the public key, so row level
// security returns no rows, and it changes nothing. A failed read answers 502 so the cron log shows it.
import { readFile } from "node:fs/promises";

export async function GET() {
  let ok = false;
  let status = 0;
  try {
    // One source for the address and key: the same public settings the app uses.
    const config = await readFile(new URL("../app/config.js", import.meta.url), "utf8");
    const setting = (name) => config.match(new RegExp(`${name}: *"([^"]+)"`))[1];
    const res = await fetch(`${setting("SUPABASE_URL")}/rest/v1/profiles?select=id&limit=1`, {
      headers: { apikey: setting("SUPABASE_ANON_KEY") },
      signal: AbortSignal.timeout(20000),
    });
    ok = res.ok;
    status = res.status;
  } catch (e) {
    console.error("keepalive", e);
  }
  if (!ok) {
    console.error("keepalive: Supabase answered", status);
  }
  return Response.json({ ok, status }, { status: ok ? 200 : 502, headers: { "cache-control": "no-store" } });
}

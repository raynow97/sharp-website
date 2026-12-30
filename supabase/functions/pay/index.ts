// Sharp payments: one payment gives one year of Sharp Pro, with no renewal.
// Creates a Razorpay order and verifies the payment signature.
// Secrets (set with `supabase secrets set`): RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, PRICE_PAISE (default 99900).
// SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

const KEY_ID = Deno.env.get("RAZORPAY_KEY_ID") ?? "";
const SECRET = Deno.env.get("RAZORPAY_KEY_SECRET") ?? "";
const PRICE = Number(Deno.env.get("PRICE_PAISE") ?? "99900");
const RENEW_DAYS = 30; // Pro can be bought again only in its last days. The same number is in app/js/plan.js.
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

async function hmacHex(msg: string) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(msg));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function same(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  if (!KEY_ID || !SECRET) return json({ error: "not configured" }, 500);

  const auth = req.headers.get("Authorization") ?? "";
  const { data: u } = await admin.auth.getUser(auth.replace(/^Bearer /, ""));
  const user = u?.user;
  if (!user) return json({ error: "auth" }, 401);

  let body: Record<string, string> = {};
  try { body = await req.json(); } catch { /* empty */ }

  if (body.action === "order") {
    const { data: p } = await admin.from("profiles").select("plan,plan_until").eq("id", user.id).maybeSingle();
    if (p?.plan === "pro" && (!p.plan_until || Date.parse(p.plan_until) > Date.now() + RENEW_DAYS * 864e5)) return json({ error: "already paid" }, 409);
    const r = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Basic " + btoa(KEY_ID + ":" + SECRET) },
      body: JSON.stringify({ amount: PRICE, currency: "INR", receipt: "sharp_" + user.id.slice(0, 8) + "_" + Date.now(), notes: { user_id: user.id } }),
    });
    const o = await r.json();
    if (!r.ok || !o.id) return json({ error: "order failed" }, 502);
    // Without this row the payment could not be matched to the student, so do not open the checkout.
    const { error } = await admin.from("payments").insert({ user_id: user.id, order_id: o.id, amount: PRICE });
    if (error) return json({ error: "order failed" }, 502);
    return json({ order_id: o.id, amount: PRICE, key: KEY_ID });
  }

  if (body.action === "verify") {
    const oid = String(body.razorpay_order_id ?? ""), pid = String(body.razorpay_payment_id ?? ""), sig = String(body.razorpay_signature ?? "");
    if (!oid || !pid || !sig) return json({ error: "missing" }, 400);
    const { data: pay } = await admin.from("payments").select("user_id,amount").eq("order_id", oid).maybeSingle();
    if (!pay || pay.user_id !== user.id) return json({ error: "unknown order" }, 400);
    if (!same(await hmacHex(oid + "|" + pid), sig)) return json({ error: "bad signature" }, 400);
    const { data: until, error } = await admin.rpc("record_payment", { p_order: oid, p_payment: pid });
    if (error) return json({ error: "not saved" }, 500); // "restore" tries again
    return json({ ok: true, until });
  }

  if (body.action === "restore") {
    // Checks the user's orders with Razorpay, in case the app closed before "verify" ran.
    const { data: rows } = await admin.from("payments").select("order_id,status,amount").eq("user_id", user.id).order("created_at", { ascending: false }).limit(10);
    let found = false;
    for (const row of rows ?? []) {
      if (row.status !== "created") continue; // already counted, or refunded
      const r = await fetch("https://api.razorpay.com/v1/orders/" + encodeURIComponent(row.order_id) + "/payments", { headers: { Authorization: "Basic " + btoa(KEY_ID + ":" + SECRET) } });
      if (!r.ok) continue;
      const list = await r.json();
      const hit = (list.items ?? []).find((x: { status: string; amount: number }) => x.status === "captured" && x.amount >= row.amount);
      if (hit) {
        const { error } = await admin.rpc("record_payment", { p_order: row.order_id, p_payment: hit.id });
        if (!error) found = true;
      }
    }
    return json({ ok: found });
  }

  return json({ error: "action" }, 400);
});

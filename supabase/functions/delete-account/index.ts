// Deletes the signed-in user. Rows in profiles, progress, days, cards and payments go with it (on delete cascade).
// App stores require in-app account deletion.
import { createClient } from "jsr:@supabase/supabase-js@2";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const { data } = await admin.auth.getUser((req.headers.get("Authorization") ?? "").replace(/^Bearer /, ""));
  if (!data?.user) return new Response(JSON.stringify({ error: "auth" }), { status: 401, headers: cors });
  const { error } = await admin.auth.admin.deleteUser(data.user.id);
  return new Response(JSON.stringify(error ? { error: "failed" } : { ok: true }), { status: error ? 500 : 200, headers: { ...cors, "Content-Type": "application/json" } });
});

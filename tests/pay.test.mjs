/* global Request */
// Runs the real pay function with a stand-in for Supabase and Razorpay. The database rules have their own tests.
import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";

const SECRET = "shh";
const sign = (order, payment) => createHmac("sha256", SECRET).update(`${order}|${payment}`).digest("hex");
const world = { profile: null, payments: [], recorded: [], captured: {}, fetched: [] };

function from(table) {
  const match = {};
  const rows = () =>
    table === "profiles"
      ? [world.profile].filter(Boolean)
      : world.payments.filter((r) => Object.entries(match).every(([k, v]) => r[k] === v));
  const q = {
    select: () => q,
    eq: (k, v) => ((match[k] = v), q),
    order: () => q,
    limit: async () => ({ data: rows() }),
    maybeSingle: async () => ({ data: rows()[0] || null }),
    insert: async (row) => (world.payments.push({ status: "created", ...row }), { error: null }),
  };
  return q;
}
const admin = {
  auth: { getUser: async (token) => ({ data: { user: token === "asha" ? { id: "uid-asha" } : null } }) },
  from,
  rpc: async (name, args) => {
    assert.equal(name, "record_payment");
    world.recorded.push(args.p_order);
    world.payments.find((r) => r.order_id === args.p_order).status = "paid";
    return { data: "2027-12-31T00:00:00Z", error: null };
  },
};

let handler;
const source = readFileSync(new URL("../supabase/functions/pay/index.ts", import.meta.url), "utf8");
const code = stripTypeScriptTypes(source.replace(/^import .*createClient.*$/m, ""));
const env = {
  RAZORPAY_KEY_ID: "rzp_test",
  RAZORPAY_KEY_SECRET: SECRET,
  SUPABASE_URL: "x",
  SUPABASE_SERVICE_ROLE_KEY: "x",
};
const razorpay = async (url, options = {}) => {
  world.fetched.push(options.body ? JSON.parse(options.body) : url);
  if (options.method === "POST") {
    return Response.json({ id: `order_${world.payments.length + 1}` });
  }
  const id = url.split("/").at(-2);
  return Response.json({ items: world.captured[id] || [] });
};
new Function("Deno", "createClient", "fetch", code)(
  { env: { get: (k) => env[k] }, serve: (fn) => (handler = fn) },
  () => admin,
  razorpay,
);
const call = async (body, token = "asha") => {
  const r = await handler(
    new Request("http://x", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    }),
  );
  return { status: r.status, ...(await r.json()) };
};
const reset = (profile) =>
  Object.assign(world, { profile, payments: [], recorded: [], captured: {}, fetched: [] });
const inDays = (n) => new Date(Date.now() + n * 864e5).toISOString();

test("an order costs 999 rupees and opens only when Pro can be bought", async () => {
  reset({ plan: "free" });
  assert.equal((await call({ action: "order" }, "nobody")).status, 401);
  assert.deepEqual(await call({ action: "order" }), {
    status: 200,
    order_id: "order_1",
    amount: 99900,
    key: "rzp_test",
  });
  assert.equal(world.fetched[0].amount, 99900);
  for (const [until, status] of [
    [inDays(200), 409],
    [null, 409],
    [inDays(20), 200],
    [inDays(-5), 200],
  ]) {
    reset({ plan: "pro", plan_until: until });
    assert.equal((await call({ action: "order" })).status, status, `ends ${until}`);
  }
});

test("only a signed payment for the student's own order counts", async () => {
  reset({ plan: "free" });
  await call({ action: "order" });
  world.payments.push({ user_id: "uid-other", order_id: "theirs", amount: 99900, status: "created" });
  const verify = (order, signature) =>
    call({
      action: "verify",
      razorpay_order_id: order,
      razorpay_payment_id: "p1",
      razorpay_signature: signature,
    });
  assert.equal((await verify("order_1", "bad")).status, 400);
  assert.equal((await verify("theirs", sign("theirs", "p1"))).status, 400);
  assert.deepEqual(world.recorded, []);
  assert.deepEqual(await verify("order_1", sign("order_1", "p1")), {
    status: 200,
    ok: true,
    until: "2027-12-31T00:00:00Z",
  });
  assert.deepEqual(world.recorded, ["order_1"]);
});

test("restore finds a captured payment and never counts one twice", async () => {
  reset({ plan: "free" });
  const row = (order_id, status) => ({ user_id: "uid-asha", order_id, amount: 99900, status });
  world.payments.push(row("a", "paid"), row("b", "refunded"), row("c", "created"), row("d", "created"));
  world.captured = {
    a: [{ id: "pa", status: "captured", amount: 99900 }],
    b: [{ id: "pb", status: "captured", amount: 99900 }],
    c: [{ id: "pc", status: "failed", amount: 99900 }],
    d: [{ id: "pd", status: "captured", amount: 99900 }],
  };
  assert.equal((await call({ action: "restore" })).ok, true);
  assert.deepEqual(world.recorded, ["d"]);
  assert.equal((await call({ action: "restore" })).ok, false);
  assert.deepEqual(world.recorded, ["d"]);
});

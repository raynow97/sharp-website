// Runs the real schema and migrations in an in-process Postgres.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

const root = new URL("../supabase/", import.meta.url);
const uid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

async function database() {
  const db = new PGlite();
  // What Supabase provides before our schema runs, with its default grants.
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth; create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
    grant usage on schema public, auth to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;`);
  await db.exec(readFileSync(new URL("schema.sql", root), "utf8"));
  for (const f of readdirSync(new URL("migrations/", root)).sort()) {
    await db.exec(readFileSync(new URL(`migrations/${f}`, root), "utf8"));
  }
  for (let n = 1; n <= 5; n++) {
    await db.query("insert into auth.users (id) values ($1)", [uid(n)]);
  }
  const as = async (n, sql, args = []) => {
    await db.exec(`set role authenticated; set request.uid = '${n ? uid(n) : ""}'`);
    try {
      return (await db.query(sql, args)).rows;
    } finally {
      await db.exec("reset role; reset request.uid");
    }
  };
  const redeem = async (n, code) => (await as(n, "select redeem_code($1) r", [code]))[0].r;
  const create = async (...args) =>
    (await db.query("select create_licence($1, $2, $3) c", [args[0], args[1], args[2] ?? null])).rows[0].c;
  const plan = async (n) =>
    (await db.query("select plan, licence from profiles where id = $1", [uid(n)])).rows[0];
  const daysLeft = async (n) =>
    (
      await db.query(
        "select round(extract(epoch from plan_until - now()) / 86400)::int d from profiles where id = $1",
        [uid(n)],
      )
    ).rows[0].d;
  const pay = async (n, order) => {
    await db.query("insert into payments (user_id, order_id, amount) values ($1, $2, 99900)", [
      uid(n),
      order,
    ]);
    await db.query("select record_payment($1, $2)", [order, `pay_${order}`]);
  };
  return { db, as, redeem, create, plan, daysLeft, pay };
}

test("a code opens Pro for a year until the seats run out", async () => {
  const { redeem, create, plan, daysLeft, db } = await database();
  const code = await create("ABC Classes", 2);
  assert.match(code, /^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{2}$/);
  const first = await redeem(1, code);
  assert.equal(first.ok, true);
  assert.equal(first.name, "ABC Classes");
  assert.ok([365, 366].includes(await daysLeft(1)));
  assert.deepEqual(await plan(1), { plan: "pro", licence: "ABC Classes" });
  assert.equal((await redeem(1, code)).ok, true, "redeeming twice is harmless");
  assert.ok((await daysLeft(1)) <= 366, "and adds no time");
  assert.equal((await redeem(2, ` ${code.toLowerCase().replaceAll("-", " ")} `)).ok, true, "typed loosely");
  assert.deepEqual(await redeem(3, code), { ok: false, reason: "full" });
  assert.equal((await plan(3)).plan, "free");
  await db.query("delete from auth.users where id = $1", [uid(1)]);
  assert.equal((await redeem(3, code)).ok, true, "a deleted account frees its seat");
});

test("unknown, expired and closed codes are refused", async () => {
  const { redeem, create, db } = await database();
  assert.deepEqual(await redeem(1, "NOPE"), { ok: false, reason: "unknown" });
  assert.deepEqual(await redeem(1, ""), { ok: false, reason: "unknown" });
  assert.deepEqual(await redeem(1, await create("Old", 5, "2020-01-01")), { ok: false, reason: "closed" });
  const code = await create("Closed", 5);
  await db.query("select revoke_licence($1)", [code]);
  assert.deepEqual(await redeem(1, code), { ok: false, reason: "closed" });
});

test("revoking takes back only the time the code gave", async () => {
  const { redeem, create, plan, daysLeft, pay, db } = await database();
  const code = await create("ABC", 5);
  await redeem(1, code);
  await redeem(2, code);
  await pay(2, "o1");
  assert.ok((await daysLeft(2)) >= 730);
  assert.equal((await db.query("select revoke_licence($1) n", [code])).rows[0].n, 2);
  assert.deepEqual(await plan(1), { plan: "free", licence: "" });
  assert.deepEqual(await plan(2), { plan: "pro", licence: "" });
  assert.ok([365, 366].includes(await daysLeft(2)));
});

test("a payment counts once, renewal keeps the days left, and a refund takes the year back", async () => {
  const { db, plan, daysLeft, pay } = await database();
  await pay(1, "o1");
  await db.query("select record_payment('o1', 'pay_o1')");
  assert.ok([365, 366].includes(await daysLeft(1)));
  await db.query("update profiles set plan_until = now() + interval '10 days' where id = $1", [uid(1)]);
  await pay(1, "o2");
  assert.ok([375, 376].includes(await daysLeft(1)));
  await db.query("select refund_payment('o2')");
  assert.equal(await daysLeft(1), 10);
  await db.query("select record_payment('o2', 'pay_o2')");
  assert.equal(await daysLeft(1), 10, "a refunded order cannot be used again");
  await assert.rejects(db.query("select refund_payment('o2')"), /no paid order/);

  await pay(2, "o3");
  await db.query("select refund_payment('o3')");
  assert.equal((await plan(2)).plan, "free");
});

test("after the year a student needs a new code, and the old seat stays used", async () => {
  const { redeem, create, daysLeft, db } = await database();
  const old = await create("ABC", 1);
  await redeem(1, old);
  await db.query("update profiles set plan_until = now() - interval '1 day' where id = $1", [uid(1)]);
  assert.deepEqual(await redeem(1, old), { ok: false, reason: "used" });
  assert.equal((await redeem(1, await create("ABC", 1))).ok, true);
  assert.ok([365, 366].includes(await daysLeft(1)), "the new year starts today");
  assert.deepEqual(await redeem(2, old), { ok: false, reason: "full" });
});

test("the review account never ends and does not use a seat", async () => {
  const { redeem, create, db } = await database();
  await db.query("update profiles set plan = 'pro' where id = $1", [uid(1)]);
  assert.equal((await redeem(1, await create("ABC", 1))).ok, true);
  assert.equal(Number((await db.query("select used from licence_usage()")).rows[0].used), 0);
  assert.equal((await db.query("select plan_until u from profiles where id = $1", [uid(1)])).rows[0].u, null);
});

test("students cannot read codes, make codes or give themselves Pro", async () => {
  const { as, create } = await database();
  await create("ABC", 1);
  const denied = /permission denied/;
  await assert.rejects(as(1, "select * from licences"), denied);
  await assert.rejects(as(1, "select * from licence_members"), denied);
  await assert.rejects(as(1, "select create_licence('Me', 9)"), denied);
  await assert.rejects(as(1, "select * from licence_usage()"), denied);
  await assert.rejects(as(1, "select revoke_licence('X')"), denied);
  await assert.rejects(as(1, "update profiles set plan = 'pro'"), denied);
  await assert.rejects(as(1, "update profiles set licence = 'x'"), denied);
  await assert.rejects(as(1, "update profiles set plan_until = now()"), denied);
  await assert.rejects(as(1, "select record_payment('o', 'p')"), denied);
  await assert.rejects(as(1, "select refund_payment('o')"), denied);
  await assert.rejects(as(1, "select * from add_year(auth.uid(), '')"), denied);
  await assert.rejects(as(1, "select take_back(auth.uid(), now(), now())"), denied);
  await assert.rejects(as(null, "select redeem_code('X')"), /sign in first/);
});

test("a throwaway email cannot make or move to an account", async () => {
  const { db, as } = await database();
  const list = readFileSync(new URL("blocked-domains.txt", root), "utf8").trim().split("\n");
  assert.ok(list.length > 12000);
  assert.deepEqual(
    list.filter((d) => d !== d.toLowerCase() || !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(d)),
    [],
  );
  await db.query("insert into blocked_email_domains (domain) select unnest($1::text[])", [list]);
  let n = 10;
  const join = (email) => db.query("insert into auth.users (id, email) values ($1, $2)", [uid(++n), email]);
  for (const bad of ["a@mailinator.com", "a@x.y.mailinator.com", "A@YOPmail.com", "a@blobapps.com"]) {
    await assert.rejects(join(bad), { code: "PT403", message: "email_domain_not_allowed" }, bad);
  }
  for (const d of [
    "gmail.com yahoo.com yahoo.co.in outlook.com hotmail.com live.com icloud.com rediffmail.com zohomail.in",
    "proton.me privaterelay.appleid.com duck.com my-mailinator.com iitb.ac.in getsharpapp.com",
  ].flatMap((x) => x.split(" "))) {
    await join(`a@${d}`);
  }
  await assert.rejects(db.query("update auth.users set email = 'b@yopmail.com' where email = 'a@gmail.com'"));
  await assert.rejects(as(1, "select * from blocked_email_domains"), /permission denied/);
});

test("an account made before its domain was blocked keeps working", async () => {
  const { db } = await database();
  await db.query("update auth.users set email = 'a@later.com' where id = $1", [uid(1)]);
  await db.query("insert into blocked_email_domains (domain) values ('later.com')");
  await db.query("update auth.users set email = 'a@later.com' where id = $1", [uid(1)]);
});

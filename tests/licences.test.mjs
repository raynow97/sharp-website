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
  return { db, as, redeem, create, plan };
}

test("a code opens Lifetime until the seats run out", async () => {
  const { redeem, create, plan, db } = await database();
  const code = await create("ABC Classes", 2);
  assert.match(code, /^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{2}$/);
  assert.deepEqual(await redeem(1, code), { ok: true, name: "ABC Classes" });
  assert.deepEqual(await plan(1), { plan: "lifetime", licence: "ABC Classes" });
  assert.equal((await redeem(1, code)).ok, true, "redeeming twice is harmless");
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

test("revoking takes access back, except from students who paid", async () => {
  const { redeem, create, plan, db } = await database();
  const code = await create("ABC", 5);
  await redeem(1, code);
  await redeem(2, code);
  await db.query(
    "insert into payments (user_id, order_id, amount, status) values ($1, 'o1', 50000, 'paid')",
    [uid(2)],
  );
  await db.query("select revoke_licence($1)", [code]);
  assert.deepEqual(await plan(1), { plan: "free", licence: "" });
  assert.deepEqual(await plan(2), { plan: "lifetime", licence: "" });
});

test("a student who already paid does not use a seat", async () => {
  const { redeem, create, db } = await database();
  await db.query("update profiles set plan = 'lifetime' where id = $1", [uid(1)]);
  assert.equal((await redeem(1, await create("ABC", 1))).ok, true);
  assert.equal(Number((await db.query("select used from licence_usage()")).rows[0].used), 0);
});

test("students cannot read codes, make codes or give themselves Lifetime", async () => {
  const { as, create } = await database();
  await create("ABC", 1);
  const denied = /permission denied/;
  await assert.rejects(as(1, "select * from licences"), denied);
  await assert.rejects(as(1, "select * from licence_members"), denied);
  await assert.rejects(as(1, "select create_licence('Me', 9)"), denied);
  await assert.rejects(as(1, "select * from licence_usage()"), denied);
  await assert.rejects(as(1, "select revoke_licence('X')"), denied);
  await assert.rejects(as(1, "update profiles set plan = 'lifetime'"), denied);
  await assert.rejects(as(1, "update profiles set licence = 'x'"), denied);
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

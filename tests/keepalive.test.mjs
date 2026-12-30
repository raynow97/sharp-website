import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GET } from "../api/keepalive.mjs";

const realFetch = globalThis.fetch;
test.afterEach(() => (globalThis.fetch = realFetch));

test("keepalive reads the database with the public key only", async () => {
  let call;
  globalThis.fetch = async (url, options) => {
    call = { url, options };
    return new Response("[]");
  };
  const res = await GET();
  assert.equal(res.status, 200);
  assert.match(call.url, /^https:\/\/[a-z]+\.supabase\.co\/rest\/v1\/profiles\?/);
  assert.equal(call.options.method, undefined, "a read, never a write");
  const claims = JSON.parse(Buffer.from(call.options.headers.apikey.split(".")[1], "base64url"));
  assert.equal(claims.role, "anon");
});

test("keepalive reports a failure when Supabase is down", async () => {
  globalThis.fetch = async () => new Response("", { status: 540 });
  assert.equal((await GET()).status, 502);
  globalThis.fetch = async () => {
    throw new Error("no network");
  };
  assert.equal((await GET()).status, 502);
});

test("each cron runs once a day, the most the free Vercel plan allows", () => {
  const { crons } = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url)));
  assert.ok(crons.length >= 3);
  crons.forEach((c) => assert.match(c.schedule, /^\d+ \d+ \* \* \*$/));
});

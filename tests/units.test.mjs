import test from "node:test";
import assert from "node:assert/strict";
import { nextSentence, paragraphs, pauseFactor, previousSentence, splitWords } from "../shared/pacing.js";
import { dropRunningLines, joinHyphens, joinShortSections, sectionsFromPages } from "../shared/files.js";
import { findFacts } from "../app/js/facts.js";

const words = splitWords("One two three four five. Six seven eight nine ten. Eleven twelve.");

test("back and forward move by sentence", () => {
  assert.equal(previousSentence(words, 9), 5, "mid sentence: its start");
  assert.equal(previousSentence(words, 6), 0, "near the start: the sentence before");
  assert.equal(previousSentence(words, 1), 0);
  assert.equal(nextSentence(words, 1), 5);
  assert.equal(nextSentence(words, 11), 11, "stays on the last word");
});

test("words pause at punctuation", () => {
  assert.equal(pauseFactor("cell"), 1);
  assert.equal(pauseFactor("cell,"), 1.5);
  assert.equal(pauseFactor("cell."), 2);
});

test("paragraphs cover every word once and end at a sentence", () => {
  const list = splitWords("This is a short sentence of nine words total. ".repeat(40));
  const p = paragraphs(list);
  assert.equal(p[0][0], 0);
  assert.equal(p.at(-1)[1], list.length);
  p.slice(1).forEach(([a], k) => assert.equal(a, p[k][1]));
  p.forEach(([, b]) => assert.match(list[b - 1], /\.$/));
});

test("PDF text loses headers, page numbers and broken words", () => {
  const pages = [1, 2, 3, 4].map(
    (n) => `Physics Notes\nBody ${"abcd"[n - 1]} of the accel-\neration page\n${n}`,
  );
  const out = dropRunningLines(pages).map(joinHyphens);
  assert.equal(out[1], "Body b of the acceleration page");
  assert.deepEqual(dropRunningLines(["a\nb"]), ["a\nb"], "short files are left alone");
});

test("pages group into named sections", () => {
  const s = sectionsFromPages(Array(5).fill("word ".repeat(1300)));
  assert.deepEqual(
    s.map((x) => x.t),
    ["Pages 1 to 2", "Pages 3 to 4", "Page 5"],
  );
});

test("a cover page joins the first chapter", () => {
  const long = "word ".repeat(100).trim();
  const s = joinShortSections([
    { t: "Cover", x: "My Book" },
    { t: "Chapter 1", x: long },
    { t: "End", x: "Bye" },
  ]);
  assert.equal(s.length, 1);
  assert.equal(s[0].t, "Chapter 1");
  assert.ok(s[0].x.startsWith("My Book") && s[0].x.endsWith("Bye"));
  assert.equal(joinShortSections([{ t: "", x: "tiny note" }])[0].x, "tiny note");
});

test("facts become questions with short answers", () => {
  const facts = findFacts(
    "The tendency to resist a change in motion is called inertia. This is easy. The SI unit of electric charge is coulomb, named after a scientist.",
  );
  assert.deepEqual(
    facts.map((f) => f.a),
    ["inertia", "coulomb"],
  );
  assert.ok(facts.every((f) => f.q.includes("____")));
});

test("a sentence that names nothing makes no question", () => {
  const facts = findFacts(
    "If the first term is a and the common ratio is r, this is a geometric sequence. Inside is a mass of cells called the nucellus. The mean free path is the average distance a molecule travels between two collisions.",
  );
  assert.deepEqual(
    facts.map((f) => f.a),
    ["mean free path"],
  );
});

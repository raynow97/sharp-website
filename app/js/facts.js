/* Finds facts in plain text and turns them into fill-in-the-blank questions. Rules only, no AI:
   definitions, names, units and proportions. When a sentence is in doubt it is skipped. */
export const BLANK = "____";
const VAGUE_WORDS = new Set(
  "result answer value quantity thing way idea reason process method part case example point rule number unit term word name type kind form effect change answer first second last next constant factor".split(
    " ",
  ),
);
// "If f is ..." or "Inside is ...": the words before the verb are not the name of a thing.
const NOT_A_NAME =
  /^(if|so|here|suppose|knowing|main|most|thus|hence|then|inside|outside|further|where|when|while|from|at|in|on|for|as|by|with|after|before|during|under|near|between|because|since|both|all|only|lowest|highest|third|person|head|term|full|opposition)\b|\b(it|them|these|those|word|product)$/i;
/** Returns up to `max` { q, a } pairs. */
export function findFacts(text, max = 6) {
  const out = [];
  const seen = new Set();
  const sents = text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+(?=[A-Z0-9])/)
    .map((s) => s.trim())
    .filter((s) => /[.!?]$/.test(s));
  const add = (q, a) => {
    a = a
      .replace(/^(the|a|an)\s+/i, "")
      .replace(/[.,;:]+$/, "")
      .trim();
    if (!a || a.split(" ").length > 4 || q.length < 25 || q.length > 170) {
      return;
    }
    if (q.startsWith(BLANK) && q.split(" ").length < 7) {
      return;
    }
    if (
      /^(its|it|here|this|these|those|they|he|she|there|such)\b/i.test(q) ||
      /\b(the opposite|the same|above|below|former|latter)\b/i.test(`${a} ${q}`)
    ) {
      return;
    }
    if (/\b(power|times|of|and|or|to)$/i.test(a)) {
      return;
    }
    const k = q.toLowerCase();
    if (seen.has(k)) {
      return;
    }
    seen.add(k);
    out.push({ q, a });
  };
  for (const s of sents) {
    const n = s.split(" ").length;
    if (n < 6 || n > 40 || /[=<>^\\]/.test(s)) {
      continue;
    }
    let m;
    if (
      (m = s.match(
        /^(.{8,}?)\b(is called|are called|is known as|are known as|is termed|are termed|is named)\s+(?:the |a |an )?([^,;]+?)[.!?]$/i,
      ))
    ) {
      add(`${m[1] + m[2]} ${BLANK}.`, m[3]);
      continue;
    }
    if ((m = s.match(/^(.*\bSI unit of [^,]+? is) (?:the )?([a-z][a-z\- ]{1,30}?)(?: \(.*\))?[.,]/i))) {
      add(`${m[1]} ${BLANK}.`, m[2]);
      continue;
    }
    if (
      (m = s.match(
        /^(.{6,}?)\b(equals|is equal to|is proportional to|is inversely proportional to)\s+([^,;]+?)[.!?]$/i,
      ))
    ) {
      add(`${m[1] + m[2]} ${BLANK}.`, m[3]);
      continue;
    }
    if (
      (m = s.match(
        /^((?:The |A |An )?[A-Za-z][\w\-']*(?: [\w\-']+){0,3}) (is|are) ((?:the|a|an|defined as) .{12,})$/,
      ))
    ) {
      const subj = m[1];
      const pred = m[3];
      const core = subj.replace(/^(the|a|an) /i, "").toLowerCase();
      if (
        /^(this|that|it|its|their|his|her|our|they|there|these|those|he|she|one|each|which|what|such|another|other)\b/i.test(
          subj,
        ) ||
        VAGUE_WORDS.has(core) ||
        NOT_A_NAME.test(core) ||
        /^the same\b|, and |, but /i.test(pred)
      ) {
        continue;
      }
      add(`${BLANK} ${m[2]} ${pred}`, subj);
    }
  }
  return out.slice(0, max);
}

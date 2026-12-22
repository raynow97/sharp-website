/* Reading rhythm: how long each word stays, and which letter the eye rests on. */

/** Longer pause at the end of a sentence, a shorter one at a comma, a little extra for long words. */
export const pauseFactor = (word) => {
  let m = 1;
  if (/[.!?]["')]?$/.test(word)) {
    m = 2;
  } else if (/[,;:]$/.test(word)) {
    m = 1.5;
  }
  return word.length > 8 ? m * 1.2 : m;
};

/** Index of the letter to hold in the centre for a word of `n` letters. */
export const focusIndex = (n) => (n <= 1 ? 0 : n <= 5 ? 1 : n <= 9 ? 2 : n <= 13 ? 3 : 4);

export const splitWords = (text) => text.trim().split(/\s+/).filter(Boolean);

const endsSentence = (word) => /[.!?]["')\]”’]*$/.test(word);

/** Start of the sentence that holds word `i`. */
export function sentenceStart(words, i) {
  let k = i;
  while (k > 0 && !endsSentence(words[k - 1])) {
    k--;
  }
  return k;
}

/** Index just after the last word of the sentence that holds word `i`. */
export function sentenceEnd(words, i) {
  let k = i;
  while (k < words.length - 1 && !endsSentence(words[k])) {
    k++;
  }
  return k + 1;
}

/** Where "back" goes: the start of this sentence, or the one before if we are already near its start. */
export function previousSentence(words, i) {
  const start = sentenceStart(words, i);
  return i - start > 3 || start === 0 ? start : sentenceStart(words, start - 1);
}

export const nextSentence = (words, i) => Math.min(words.length - 1, sentenceEnd(words, i));

/** Groups words into paragraphs of whole sentences, about `size` words each. Returns [start, end) pairs. */
export function paragraphs(words, size = 60) {
  const out = [];
  let start = 0;
  for (let i = 0; i < words.length; i++) {
    const n = i - start + 1;
    if ((n >= size && endsSentence(words[i])) || n >= size * 3 || i === words.length - 1) {
      out.push([start, i + 1]);
      start = i + 1;
    }
  }
  return out;
}

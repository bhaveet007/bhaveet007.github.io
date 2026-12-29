/** One word of a text: its stem, the word as written, its position, and where it sits in the string. */
export type Token = { term: string; word: string; pos: number; start: number; end: number };
const STOP = new Set("a an and are as at be been but by can did do does for from had has have how if in into is it its no not of on one or our so that the their then they this to was we were when which while who will with you".split(" "));
const VOWEL = /[aeiouy]/;

/** Light stemming: plurals, -ed, -ing and a final e. It never tries to be a dictionary. */
export function stem(w: string): string {
  if (w.length < 4 || /\d/.test(w)) return w;
  if (w.endsWith("ies") && w.length > 4) w = w.slice(0, -3) + "y";
  else if (/(?:ss|sh|ch|x|z)es$/.test(w)) w = w.slice(0, -2);
  else if (/[^su]s$/.test(w) && !w.endsWith("is")) w = w.slice(0, -1);
  if (w.endsWith("ied") && w.length > 4) w = w.slice(0, -3) + "y";
  else {
    const cut = w.replace(/(?:(?<!e)ed|ing)$/, "");
    if (cut !== w && cut.length > 2 && VOWEL.test(cut)) w = /([^aeiouylsz])\1$/.test(cut) ? cut.slice(0, -1) : cut;
  }
  return w.length > 3 && w.endsWith("e") ? w.slice(0, -1) : w;
}
/** Stop words are dropped but still use up a position, so phrases keep their real spacing. */
export function analyse(text: string, from = 0): Token[] {
  const out: Token[] = [];
  let pos = from;
  for (const m of text.matchAll(/[\p{L}\p{N}]+/gu)) {
    const word = m[0].toLowerCase();
    if (!STOP.has(word)) out.push({ term: stem(word), word, pos, start: m.index, end: m.index + m[0].length });
    pos++;
  }
  return out;
}

export type Trie = { next: Map<string, Trie>; word?: string };
export function buildTrie(words: Iterable<string>): Trie {
  const root: Trie = { next: new Map() };
  for (const word of words) {
    let n = root;
    for (const ch of word) { let c = n.next.get(ch); if (!c) n.next.set(ch, c = { next: new Map() }); n = c; }
    n.word = word;
  }
  return root;
}
export function* wordsUnder(n: Trie): Generator<string> { if (n.word !== undefined) yield n.word; for (const c of n.next.values()) yield* wordsUnder(c); }

/** Walks the trie carrying one row of the edit-distance table per letter, and drops a branch once every
 *  cell passes the limit. Whole groups of words are ruled out together. Swapping two neighbours is one edit. */
export function fuzzy(root: Trie, target: string, max: number, asPrefix = false): Map<string, number> {
  const found = new Map<string, number>(), n = target.length;
  const keep = (word: string, d: number) => { if (d < (found.get(word) ?? Infinity)) found.set(word, d); };
  const walk = (node: Trie, row: number[], above: number[] | null, letter: string) => {
    if (row[n] <= max) { if (asPrefix) for (const w of wordsUnder(node)) keep(w, row[n]); else if (node.word !== undefined) keep(node.word, row[n]); }
    // A swap can still rescue a branch from the row above, so both rows must be past the limit.
    if (Math.min(...row) > max && (!above || Math.min(...above) >= max)) return;
    for (const [ch, child] of node.next) {
      const next = [row[0] + 1];
      for (let i = 1; i <= n; i++) {
        next[i] = Math.min(next[i - 1] + 1, row[i] + 1, row[i - 1] + (target[i - 1] === ch ? 0 : 1));
        if (above && i > 1 && target[i - 1] === letter && target[i - 2] === ch) next[i] = Math.min(next[i], above[i - 2] + 1);
      }
      walk(child, next, row, ch);
    }
  };
  walk(root, Array.from({ length: n + 1 }, (_, i) => i), null, "");
  return found;
}
export const editsAllowed = (word: string) => (word.length < 4 ? 0 : word.length < 7 ? 1 : 2);

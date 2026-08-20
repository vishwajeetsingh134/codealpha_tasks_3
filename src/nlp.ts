/**
 * Lightweight NLP utilities implemented in plain TypeScript.
 * These mirror what you'd typically do with NLTK / spaCy:
 *   - tokenize + clean
 *   - stop-word removal
 *   - simple suffix stemming (Porter-lite)
 *   - TF-IDF vectorization
 *   - cosine similarity for intent matching
 */

const STOPWORDS = new Set([
  "a","an","the","and","or","but","if","then","else","of","for","to","in","on",
  "at","by","with","from","as","is","are","am","was","were","be","been","being",
  "do","does","did","doing","done","have","has","had","having","i","you","he",
  "she","it","we","they","me","him","her","us","them","my","your","his","its",
  "our","their","this","that","these","those","what","which","who","whom",
  "whose","how","when","where","why","can","could","should","would","will",
  "shall","may","might","must","not","no","yes","so","just","than","too","very",
  "s","t","don","now","d","ll","m","o","re","ve","y","ain","aren","couldn",
  "didn","doesn","hadn","hasn","haven","isn","ma","mightn","mustn","needn",
  "shan","shouldn","wasn","weren","won","wouldn","about","into","through","up",
  "down","out","over","under","again","further",
]);

/** Very small Porter-style suffix stripper — good enough for FAQ matching. */
function stem(word: string): string {
  let w = word;
  // Handle common plurals & tenses
  const rules: Array<[RegExp, string]> = [
    [/(ss|us|is)$/i, "$1"],       // keep
    [/ies$/i, "y"],
    [/ves$/i, "f"],
    [/ches$/i, "ch"],
    [/shes$/i, "sh"],
    [/xes$/i, "x"],
    [/ses$/i, "s"],
    [/ings?$/i, ""],
    [/edly$/i, ""],
    [/edness$/i, ""],
    [/ed$/i, ""],
    [/ly$/i, ""],
    [/ment$/i, ""],
    [/ness$/i, ""],
    [/ers?$/i, ""],
    [/ors?$/i, ""],
    [/tion$/i, "t"],
    [/est$/i, ""],
    [/s$/i, ""],
  ];
  for (const [re, repl] of rules) {
    if (re.test(w) && w.length > 4) {
      w = w.replace(re, repl);
      break;
    }
  }
  return w;
}

/** Tokenize + clean + stopword removal + stemming. */
export function preprocess(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s'-]/g, " ")
    .replace(/['-]/g, "")
    .split(/\s+/)
    .filter(Boolean)
    .filter((t) => !STOPWORDS.has(t) && t.length > 1)
    .map(stem);
}

/** Term-frequency map for a token list. */
function termFreq(tokens: string[]): Map<string, number> {
  const tf = new Map<string, number>();
  for (const t of tokens) tf.set(t, (tf.get(t) ?? 0) + 1);
  return tf;
}

export type Corpus = {
  docs: Map<string, number>[]; // TF per document
  idf: Map<string, number>;    // Inverse document frequency
};

export function buildCorpus(documents: string[][]): Corpus {
  const N = documents.length;
  const df = new Map<string, number>();
  const docs = documents.map((tokens) => {
    const tf = termFreq(tokens);
    for (const term of tf.keys()) df.set(term, (df.get(term) ?? 0) + 1);
    return tf;
  });
  const idf = new Map<string, number>();
  for (const [term, count] of df) {
    // Smoothed IDF
    idf.set(term, Math.log((N + 1) / (count + 1)) + 1);
  }
  return { docs, idf };
}

/** Compute a TF-IDF weighted vector as a sparse map. */
export function tfidfVector(
  tokens: string[],
  idf: Map<string, number>
): Map<string, number> {
  const tf = termFreq(tokens);
  const vec = new Map<string, number>();
  const len = tokens.length || 1;
  for (const [term, count] of tf) {
    const weight = (count / len) * (idf.get(term) ?? Math.log(2));
    vec.set(term, weight);
  }
  return vec;
}

export function cosineSimilarity(
  a: Map<string, number>,
  b: Map<string, number>
): number {
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (const v of a.values()) magA += v * v;
  for (const v of b.values()) magB += v * v;
  // iterate over smaller map
  const [small, big] = a.size < b.size ? [a, b] : [b, a];
  for (const [k, v] of small) {
    const w = big.get(k);
    if (w !== undefined) dot += v * w;
  }
  if (magA === 0 || magB === 0) return 0;
  return dot / (Math.sqrt(magA) * Math.sqrt(magB));
}

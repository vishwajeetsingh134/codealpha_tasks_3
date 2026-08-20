/**
 * A trained N-gram (Markov) sequence model over (pitch, duration) events.
 *
 * This is the same family of models used as a baseline before switching to
 * LSTM/GRU networks — after tokenising note events, we learn transition
 * probabilities  P(x_t | x_{t-n}, ..., x_{t-1}) from the training corpus.
 * Sampling uses a temperature parameter to control creativity, exactly as in
 * neural language / music models (Magenta MelodyRNN, PerformanceRNN, etc.).
 */

import type { Note } from "./training-data";

export type Token = string; // "pitch:duration"

export type MarkovModel = {
  order: number;
  transitions: Map<string, Map<Token, number>>;
  startStates: string[];
  vocab: Token[];
};

const KEY_SEP = "|";

function noteToToken(n: Note): Token {
  return `${n[0]}:${n[1]}`;
}

function tokenToNote(t: Token): Note {
  const [p, d] = t.split(":");
  return [parseInt(p, 10), parseFloat(d)];
}

function stateKey(tokens: Token[]): string {
  return tokens.join(KEY_SEP);
}

/** Train an order-N Markov model on a corpus of note sequences. */
export function trainModel(sequences: Note[][], order = 2): MarkovModel {
  const transitions = new Map<string, Map<Token, number>>();
  const startStates: string[] = [];
  const vocab = new Set<Token>();

  for (const seq of sequences) {
    const tokens = seq.map(noteToToken);
    tokens.forEach((t) => vocab.add(t));
    if (tokens.length <= order) continue;

    startStates.push(stateKey(tokens.slice(0, order)));

    for (let i = 0; i + order < tokens.length; i++) {
      const key = stateKey(tokens.slice(i, i + order));
      const next = tokens[i + order];
      let bucket = transitions.get(key);
      if (!bucket) {
        bucket = new Map();
        transitions.set(key, bucket);
      }
      bucket.set(next, (bucket.get(next) ?? 0) + 1);
    }
  }

  return {
    order,
    transitions,
    startStates,
    vocab: Array.from(vocab),
  };
}

/** Temperature-controlled sampling from a weighted distribution. */
function sample(
  distribution: Map<Token, number>,
  temperature: number
): Token {
  const entries = Array.from(distribution.entries());
  const total = entries.reduce((s, [, c]) => s + c, 0);
  // Convert counts to probabilities, apply temperature via log-softmax trick.
  const t = Math.max(0.05, temperature);
  const logits = entries.map(([, c]) => Math.log(c / total) / t);
  const maxLogit = Math.max(...logits);
  const exps = logits.map((l) => Math.exp(l - maxLogit));
  const sumExp = exps.reduce((a, b) => a + b, 0);
  const probs = exps.map((e) => e / sumExp);

  let r = Math.random();
  for (let i = 0; i < entries.length; i++) {
    r -= probs[i];
    if (r <= 0) return entries[i][0];
  }
  return entries[entries.length - 1][0];
}

/** Generate a new sequence of note events using the trained model. */
export function generate(
  model: MarkovModel,
  length: number,
  temperature = 1.0,
  seed?: string
): Note[] {
  if (model.startStates.length === 0) return [];

  const start =
    seed && model.transitions.has(seed)
      ? seed
      : model.startStates[Math.floor(Math.random() * model.startStates.length)];

  const state = start.split(KEY_SEP);
  const output: Token[] = [...state];

  while (output.length < length) {
    const key = stateKey(output.slice(-model.order));
    const dist = model.transitions.get(key);

    if (!dist || dist.size === 0) {
      // Dead end — restart from a random known state to keep the piece going.
      const restart =
        model.startStates[Math.floor(Math.random() * model.startStates.length)];
      output.push(...restart.split(KEY_SEP));
      continue;
    }
    output.push(sample(dist, temperature));
  }

  return output.slice(0, length).map(tokenToNote);
}

/** Model diagnostics for the UI. */
export function modelStats(model: MarkovModel) {
  let totalTransitions = 0;
  let maxFanout = 0;
  for (const bucket of model.transitions.values()) {
    for (const c of bucket.values()) totalTransitions += c;
    if (bucket.size > maxFanout) maxFanout = bucket.size;
  }
  return {
    states: model.transitions.size,
    vocabSize: model.vocab.length,
    totalTransitions,
    maxFanout,
    order: model.order,
  };
}

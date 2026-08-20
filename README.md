# NoteWeaver — AI Music Generator

A zero-backend, in-browser melody generator that trains an N-gram (order-N Markov) sequence model on small built-in MIDI corpora, generates new melodies with temperature-controlled autoregressive sampling, plays them live via Web Audio, and exports them as standards-compliant `.mid` files.

## Features

- **Genre-aware generation** from three curated training corpora:
  - **Classical** — Bach/Mozart-inspired, C/G major, 96 BPM
  - **Jazz** — bebop lines over ii-V-I with blue notes, F major / Bb blues, 132 BPM
  - **Ambient/Pop** — pentatonic and modal, calm, A minor / D dorian, 80 BPM
- **Four tunable parameters**: Markov order (1–4), temperature (0.3–2.0), sequence length (16–128 notes), and tempo (50–200 BPM).
- **Real-time playback** with play/pause/stop via Tone.js, live highlighting of the note currently sounding.
- **Piano-roll visualization** (SVG) plus a note-by-note chip list.
- **MIDI export** — downloads a proper SMF (format 0) `.mid` file that opens in any DAW.
- **Model diagnostics** — live count of learned states and transitions.
- **Built-in "How it works"** explainer.

## How the "AI" works

This is **not** a neural network. It's a statistical **N-gram Markov model** — the same family used as a baseline before LSTM/GRU music models:

1. **Data** (`training-data.ts`) — 15 hand-written monophonic note sequences across the three corpora.
2. **Training** (`model.ts`) — each note becomes a `pitch:duration` token; the model counts how often each context of `order` tokens is followed by each next token. Training is instant (just counting).
3. **Generation** — starts from a learned start state and samples note-by-note using **temperature-scaled log-softmax sampling** (low temp = faithful, high temp = chaotic). Dead-ends restart from a known start state so the piece always completes.
4. **Playback & export** — notes are scheduled on a Tone.js poly-synth with reverb, and written out as a standard MIDI file.

## Tech stack

- React 19 + TypeScript 5.9 (strict mode)
- Vite 7
- Tailwind CSS v4 (via `@tailwindcss/vite`)
- Tone.js 15 (Web Audio synthesis)
- Single-file production build (`vite-plugin-singlefile`)

## Getting started

```bash
npm install
npm run dev       # start the dev server
npm run build     # production build (outputs a single self-contained index.html in dist/)
npm run preview   # preview the production build
```

Open the printed local URL (default http://localhost:5173). Click **Play** once to unlock audio (browsers require a user gesture).

## Project structure

```
├── src/
│   ├── App.tsx           # Main UI, playback, and generation logic
│   ├── model.ts          # N-gram training + temperature sampling
│   ├── training-data.ts  # Built-in MIDI note corpora (classical/jazz/ambient)
│   ├── midi.ts           # Note helpers + SMF (format 0) exporter
│   ├── main.tsx          # App entry point
│   └── utils/cn.ts       # Class-name helper
├── index.html
├── package.json
└── vite.config.ts
```

## Notes

- Generation is monophonic; rests (pitch 0) occupy time but produce no sound.
- `src/nlp.ts`, `src/faqs.ts`, and `src/languages.ts` are unused leftovers from another project and are tree-shaken out of the production build.

## License

MIT
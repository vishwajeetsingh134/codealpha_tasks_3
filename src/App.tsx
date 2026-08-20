import { useEffect, useMemo, useRef, useState } from "react";
import * as Tone from "tone";
import { CORPORA, type Note } from "./training-data";
import { generate, modelStats, trainModel, type MarkovModel } from "./model";
import { midiToName, notesToMidiBlob } from "./midi";

type PlaybackState = "idle" | "playing" | "paused";

export default function App() {
  const [corpusId, setCorpusId] = useState(CORPORA[0].id);
  const [order, setOrder] = useState(2);
  const [temperature, setTemperature] = useState(1.0);
  const [length, setLength] = useState(48);
  const [tempo, setTempo] = useState(CORPORA[0].tempo);
  const [notes, setNotes] = useState<Note[]>([]);
  const [playState, setPlayState] = useState<PlaybackState>("idle");
  const [currentIndex, setCurrentIndex] = useState<number>(-1);
  const [generating, setGenerating] = useState(false);

  const corpus = useMemo(
    () => CORPORA.find((c) => c.id === corpusId) ?? CORPORA[0],
    [corpusId]
  );

  /* ---- Train model whenever corpus / order changes ---- */
  const model: MarkovModel = useMemo(
    () => trainModel(corpus.sequences, order),
    [corpus, order]
  );
  const stats = useMemo(() => modelStats(model), [model]);

  /* ---- Playback machinery (Tone.js) ---- */
  const synthRef = useRef<Tone.PolySynth | null>(null);
  const partRef = useRef<Tone.Part | null>(null);

  useEffect(() => {
    const synth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: "triangle" },
      envelope: { attack: 0.02, decay: 0.2, sustain: 0.3, release: 0.8 },
    }).toDestination();
    synth.volume.value = -8;
    // Nice-sounding reverb
    const reverb = new Tone.Reverb({ decay: 2.5, wet: 0.25 }).toDestination();
    synth.connect(reverb);
    synthRef.current = synth;
    return () => {
      partRef.current?.dispose();
      synth.dispose();
      reverb.dispose();
    };
  }, []);

  useEffect(() => {
    Tone.getTransport().bpm.value = tempo;
  }, [tempo]);

  /* ---- Auto-generate an initial melody ---- */
  useEffect(() => {
    handleGenerate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function stopPlayback() {
    partRef.current?.stop(0);
    partRef.current?.dispose();
    partRef.current = null;
    Tone.getTransport().stop();
    Tone.getTransport().cancel();
    setPlayState("idle");
    setCurrentIndex(-1);
  }

  async function handleGenerate() {
    setGenerating(true);
    stopPlayback();
    // Yield to UI so the "generating" state renders even for large sequences.
    await new Promise((r) => setTimeout(r, 60));
    const seq = generate(model, length, temperature);
    setNotes(seq);
    setTempo(corpus.tempo);
    setGenerating(false);
  }

  async function handlePlay() {
    if (notes.length === 0) return;

    if (playState === "playing") {
      Tone.getTransport().pause();
      setPlayState("paused");
      return;
    }

    if (playState === "paused") {
      Tone.getTransport().start();
      setPlayState("playing");
      return;
    }

    // Fresh start — Tone requires user gesture to unlock audio.
    await Tone.start();
    partRef.current?.dispose();
    Tone.getTransport().stop();
    Tone.getTransport().cancel();
    Tone.getTransport().position = 0;

    let cursor = 0;
    const events: Array<{
      time: number;
      pitch: number;
      duration: number;
      index: number;
    }> = [];
    notes.forEach((n, i) => {
      if (n[0] !== 0) {
        events.push({ time: cursor, pitch: n[0], duration: n[1], index: i });
      }
      cursor += n[1];
    });
    const totalBeats = cursor;

    const part = new Tone.Part((time, value) => {
      const { pitch, duration, index } = value as {
        pitch: number;
        duration: number;
        index: number;
      };
      const durSeconds = Tone.Time("4n").toSeconds() * duration * 0.95;
      synthRef.current?.triggerAttackRelease(
        Tone.Frequency(pitch, "midi").toNote(),
        durSeconds,
        time,
        0.7
      );
      Tone.getDraw().schedule(() => setCurrentIndex(index), time);
    }, events.map((e) => [e.time, e]));

    part.start(0);
    partRef.current = part;

    // Stop when finished.
    Tone.getTransport().scheduleOnce(() => {
      setPlayState("idle");
      setCurrentIndex(-1);
    }, totalBeats + 0.5);

    Tone.getTransport().start();
    setPlayState("playing");
  }

  function handleStop() {
    stopPlayback();
  }

  function handleDownload() {
    if (notes.length === 0) return;
    const blob = notesToMidiBlob(notes, tempo);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `noteweaver-${corpus.id}-${Date.now()}.mid`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  const pitches = notes.map((n) => n[0]).filter((p) => p > 0);
  const minPitch = pitches.length ? Math.min(...pitches) - 1 : 60;
  const maxPitch = pitches.length ? Math.max(...pitches) + 1 : 72;
  const pitchRange = Math.max(1, maxPitch - minPitch);
  const totalDuration = notes.reduce((s, n) => s + n[1], 0) || 1;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Ambient background */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -left-40 -top-40 h-[440px] w-[440px] rounded-full bg-fuchsia-600/25 blur-3xl" />
        <div className="absolute -right-40 top-40 h-[520px] w-[520px] rounded-full bg-cyan-500/20 blur-3xl" />
        <div className="absolute bottom-0 left-1/3 h-[400px] w-[400px] rounded-full bg-violet-500/15 blur-3xl" />
      </div>

      <div className="relative mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-12">
        {/* Header */}
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-fuchsia-500 via-violet-500 to-cyan-500 shadow-lg shadow-fuchsia-500/30">
              <MusicIcon />
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">NoteWeaver</h1>
              <p className="text-xs text-slate-400">
                AI music generation with a trained N-gram sequence model
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-slate-400 backdrop-blur-xl">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Model trained · {stats.states} states · {stats.totalTransitions} transitions
          </div>
        </header>

        <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
          {/* Control panel */}
          <aside className="space-y-4">
            {/* Genre picker */}
            <Panel title="Training corpus">
              <div className="grid grid-cols-1 gap-2">
                {CORPORA.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setCorpusId(c.id)}
                    className={`flex items-start gap-3 rounded-xl border p-3 text-left transition ${
                      c.id === corpusId
                        ? "border-fuchsia-400/40 bg-fuchsia-500/10 shadow-lg shadow-fuchsia-500/10"
                        : "border-white/10 bg-white/[0.03] hover:border-white/20 hover:bg-white/[0.06]"
                    }`}
                  >
                    <span className="text-2xl">{c.emoji}</span>
                    <div className="flex-1">
                      <p className="text-sm font-medium">{c.name}</p>
                      <p className="mt-0.5 text-[11px] leading-snug text-slate-400">
                        {c.description}
                      </p>
                      <p className="mt-1 text-[10px] text-slate-500">
                        {c.sequences.length} sequences · {c.key}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </Panel>

            {/* Model params */}
            <Panel title="Model parameters">
              <Slider
                label="Markov order (context)"
                value={order}
                min={1}
                max={4}
                step={1}
                onChange={setOrder}
                hint={
                  order === 1
                    ? "Wild & unpredictable"
                    : order === 4
                    ? "Faithful to training set"
                    : "Balanced"
                }
              />
              <Slider
                label="Temperature (creativity)"
                value={temperature}
                min={0.3}
                max={2.0}
                step={0.1}
                onChange={setTemperature}
                hint={
                  temperature < 0.7
                    ? "Conservative"
                    : temperature > 1.4
                    ? "Chaotic"
                    : "Natural"
                }
                format={(v) => v.toFixed(1)}
              />
              <Slider
                label="Sequence length (notes)"
                value={length}
                min={16}
                max={128}
                step={8}
                onChange={setLength}
              />
              <Slider
                label="Tempo (BPM)"
                value={tempo}
                min={50}
                max={200}
                step={2}
                onChange={setTempo}
              />
            </Panel>
          </aside>

          {/* Main output */}
          <main className="space-y-4">
            {/* Action bar */}
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.03] p-3 backdrop-blur-xl">
              <button
                onClick={handleGenerate}
                disabled={generating}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-br from-fuchsia-500 via-violet-500 to-cyan-500 px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-fuchsia-500/30 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {generating ? (
                  <>
                    <Spinner /> Composing…
                  </>
                ) : (
                  <>
                    <SparkIcon /> Generate new melody
                  </>
                )}
              </button>

              <div className="mx-1 h-6 w-px bg-white/10" />

              <button
                onClick={handlePlay}
                disabled={notes.length === 0}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white transition hover:border-white/20 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
                title={playState === "playing" ? "Pause" : "Play"}
              >
                {playState === "playing" ? <PauseIcon /> : <PlayIcon />}
              </button>
              <button
                onClick={handleStop}
                disabled={playState === "idle"}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white transition hover:border-white/20 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
                title="Stop"
              >
                <StopIcon />
              </button>

              <div className="ml-auto flex items-center gap-2">
                <button
                  onClick={handleDownload}
                  disabled={notes.length === 0}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-200 transition hover:border-white/20 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <DownloadIcon /> Export MIDI
                </button>
              </div>
            </div>

            {/* Piano roll */}
            <Panel title="Piano roll" subtitle={`${notes.length} notes · ${totalDuration.toFixed(1)} beats`}>
              <PianoRoll
                notes={notes}
                currentIndex={currentIndex}
                minPitch={minPitch}
                maxPitch={maxPitch}
                pitchRange={pitchRange}
                totalDuration={totalDuration}
              />
            </Panel>

            {/* Note list */}
            <Panel title="Generated sequence">
              <div className="flex max-h-48 flex-wrap gap-1.5 overflow-y-auto">
                {notes.map((n, i) => (
                  <span
                    key={i}
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 font-mono text-[11px] tabular-nums transition ${
                      i === currentIndex
                        ? "border-fuchsia-400/60 bg-fuchsia-500/20 text-white shadow-lg shadow-fuchsia-500/30"
                        : n[0] === 0
                        ? "border-white/5 bg-white/[0.02] text-slate-500"
                        : "border-white/10 bg-white/5 text-slate-300"
                    }`}
                  >
                    {midiToName(n[0])}
                    <span className="text-slate-500">·{n[1]}</span>
                  </span>
                ))}
                {notes.length === 0 && (
                  <p className="text-sm text-slate-500">
                    Click "Generate new melody" to compose a piece.
                  </p>
                )}
              </div>
            </Panel>

            {/* How it works */}
            <Panel title="How it works">
              <ol className="space-y-2 text-sm text-slate-300">
                <Step n={1}>
                  <b>Data:</b> curated MIDI-style note sequences per genre —
                  each event is <code className="rounded bg-white/10 px-1">[pitch, duration]</code>,
                  the same shape you get from parsing{" "}
                  <code className="rounded bg-white/10 px-1">.mid</code> files with music21.
                </Step>
                <Step n={2}>
                  <b>Preprocessing:</b> notes are tokenised into strings and
                  grouped into overlapping N-grams of length {order}.
                </Step>
                <Step n={3}>
                  <b>Training:</b> transition counts{" "}
                  <code className="rounded bg-white/10 px-1">
                    P(x_t | x_{"{t-n:t-1}"})
                  </code>{" "}
                  are learned from the corpus — the same objective an LSTM
                  language model optimises.
                </Step>
                <Step n={4}>
                  <b>Generation:</b> sampled autoregressively with a temperature
                  parameter — low = conservative, high = adventurous.
                </Step>
                <Step n={5}>
                  <b>Playback / export:</b> Web Audio (via Tone.js) renders the
                  synth in real time; "Export MIDI" writes a standards-compliant{" "}
                  <code className="rounded bg-white/10 px-1">.mid</code> file.
                </Step>
              </ol>
            </Panel>
          </main>
        </div>

        <footer className="mt-8 text-center text-xs text-slate-500">
          Tap play to unlock audio · MIDI files open in any DAW
        </footer>
      </div>
    </div>
  );
}

/* ---------- UI Building Blocks ---------- */

function Panel({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 backdrop-blur-xl">
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          {title}
        </h2>
        {subtitle && <span className="text-[11px] text-slate-500">{subtitle}</span>}
      </div>
      {children}
    </section>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
  hint,
  format,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  hint?: string;
  format?: (v: number) => string;
}) {
  return (
    <div className="mb-3 last:mb-0">
      <div className="mb-1.5 flex items-baseline justify-between">
        <label className="text-xs text-slate-300">{label}</label>
        <span className="font-mono text-xs tabular-nums text-fuchsia-300">
          {format ? format(value) : value}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full accent-fuchsia-500"
      />
      {hint && <p className="mt-0.5 text-[10px] text-slate-500">{hint}</p>}
    </div>
  );
}

function PianoRoll({
  notes,
  currentIndex,
  minPitch,
  maxPitch,
  pitchRange,
  totalDuration,
}: {
  notes: Note[];
  currentIndex: number;
  minPitch: number;
  maxPitch: number;
  pitchRange: number;
  totalDuration: number;
}) {
  const width = 800;
  const height = 220;
  const noteHeight = Math.max(4, height / pitchRange);

  let x = 0;
  const rects = notes.map((n, i) => {
    const w = (n[1] / totalDuration) * width;
    const y =
      n[0] === 0 ? -1000 : ((maxPitch - n[0]) / pitchRange) * (height - noteHeight);
    const rect = { x, y, w: Math.max(2, w - 1), i, pitch: n[0] };
    x += w;
    return rect;
  });

  // Grid rows for the "keyboard" (every C is highlighted)
  const rows = [];
  for (let p = minPitch; p <= maxPitch; p++) {
    const y = ((maxPitch - p) / pitchRange) * (height - noteHeight);
    const isC = p % 12 === 0;
    const isBlackKey = [1, 3, 6, 8, 10].includes(p % 12);
    rows.push({ y, isC, isBlackKey, p });
  }

  return (
    <div className="relative overflow-hidden rounded-xl border border-white/5 bg-slate-950/50">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="block h-56 w-full"
        preserveAspectRatio="none"
      >
        {/* Keyboard rows */}
        {rows.map((r) => (
          <rect
            key={r.p}
            x={0}
            y={r.y}
            width={width}
            height={noteHeight}
            fill={r.isBlackKey ? "rgba(255,255,255,0.02)" : "transparent"}
          />
        ))}
        {/* C-note lines */}
        {rows
          .filter((r) => r.isC)
          .map((r) => (
            <line
              key={`c-${r.p}`}
              x1={0}
              x2={width}
              y1={r.y}
              y2={r.y}
              stroke="rgba(255,255,255,0.08)"
              strokeDasharray="4 6"
            />
          ))}

        {/* Notes */}
        {rects.map((r) =>
          r.pitch === 0 ? null : (
            <rect
              key={r.i}
              x={r.x}
              y={r.y}
              width={r.w}
              height={noteHeight - 1}
              rx={2}
              fill={
                r.i === currentIndex
                  ? "url(#activeGrad)"
                  : "url(#noteGrad)"
              }
              opacity={r.i === currentIndex ? 1 : 0.85}
            />
          )
        )}

        <defs>
          <linearGradient id="noteGrad" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#a855f7" />
            <stop offset="1" stopColor="#22d3ee" />
          </linearGradient>
          <linearGradient id="activeGrad" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#f0abfc" />
            <stop offset="1" stopColor="#67e8f9" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-fuchsia-500 to-cyan-500 text-[10px] font-bold text-white">
        {n}
      </span>
      <span className="leading-relaxed">{children}</span>
    </li>
  );
}

/* ---------- Icons ---------- */

function MusicIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6 text-white">
      <path d="M9 18V5l12-2v13" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="18" cy="16" r="3" />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
      <path d="M7 5v14l12-7z" />
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
      <rect x="6" y="5" width="4" height="14" rx="1" />
      <rect x="14" y="5" width="4" height="14" rx="1" />
    </svg>
  );
}

function StopIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="h-3.5 w-3.5">
      <rect x="5" y="5" width="14" height="14" rx="2" />
    </svg>
  );
}

function SparkIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
      <path d="M12 3v3M12 18v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M3 12h3M18 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <path d="M7 10l5 5 5-5" />
      <path d="M12 15V3" />
    </svg>
  );
}

function Spinner() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 animate-spin" fill="none" stroke="currentColor" strokeWidth={2}>
      <circle cx="12" cy="12" r="10" opacity="0.25" />
      <path d="M12 2a10 10 0 0 1 10 10" strokeLinecap="round" />
    </svg>
  );
}

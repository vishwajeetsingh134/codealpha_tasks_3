/**
 * Minimal Standard MIDI File (SMF format 0) writer.
 * Converts a sequence of (pitch, durationInBeats) events into a downloadable
 * .mid Blob URL — the equivalent of music21's `stream.write('midi')`.
 */

import type { Note } from "./training-data";

const PPQ = 480; // ticks per quarter note

function variableLength(value: number): number[] {
  const bytes: number[] = [];
  let v = value & 0x0fffffff;
  bytes.unshift(v & 0x7f);
  v >>= 7;
  while (v > 0) {
    bytes.unshift((v & 0x7f) | 0x80);
    v >>= 7;
  }
  return bytes;
}

function u16(v: number): number[] {
  return [(v >> 8) & 0xff, v & 0xff];
}

function u32(v: number): number[] {
  return [(v >> 24) & 0xff, (v >> 16) & 0xff, (v >> 8) & 0xff, v & 0xff];
}

function str(s: string): number[] {
  return Array.from(s).map((c) => c.charCodeAt(0));
}

export function notesToMidiBlob(
  notes: Note[],
  tempoBpm = 120,
  velocity = 90
): Blob {
  const events: number[] = [];

  // Tempo meta event: FF 51 03 tt tt tt
  const microsecPerQuarter = Math.round(60_000_000 / tempoBpm);
  events.push(
    ...variableLength(0),
    0xff, 0x51, 0x03,
    (microsecPerQuarter >> 16) & 0xff,
    (microsecPerQuarter >> 8) & 0xff,
    microsecPerQuarter & 0xff
  );

  // Program change to Acoustic Grand Piano (channel 0, program 0)
  events.push(...variableLength(0), 0xc0, 0x00);

  let pendingDelta = 0;
  for (const [pitch, duration] of notes) {
    const ticks = Math.max(1, Math.round(duration * PPQ));
    if (pitch === 0) {
      // Rest — just accumulate delta before the next real note-on.
      pendingDelta += ticks;
      continue;
    }
    // Note-on
    events.push(...variableLength(pendingDelta), 0x90, pitch & 0x7f, velocity & 0x7f);
    // Note-off after `ticks` delta
    events.push(...variableLength(ticks), 0x80, pitch & 0x7f, 0x40);
    pendingDelta = 0;
  }

  // End of track: FF 2F 00
  events.push(...variableLength(0), 0xff, 0x2f, 0x00);

  const trackChunk = [...str("MTrk"), ...u32(events.length), ...events];
  const headerChunk = [
    ...str("MThd"),
    ...u32(6),
    ...u16(0),      // format 0
    ...u16(1),      // 1 track
    ...u16(PPQ),    // division
  ];

  const bytes = new Uint8Array([...headerChunk, ...trackChunk]);
  return new Blob([bytes], { type: "audio/midi" });
}

/** MIDI pitch (0-127) to human-readable note name (e.g., 60 -> "C4"). */
export function midiToName(pitch: number): string {
  if (pitch === 0) return "—";
  const names = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  const octave = Math.floor(pitch / 12) - 1;
  return `${names[pitch % 12]}${octave}`;
}

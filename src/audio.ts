// Small Web Audio synth for the two musicians: a cello-ish and a bassoon-ish voice (sawtooth through
// a filter, slow attack, delayed vibrato). No samples; good enough for a joke, replace with
// recordings (an <audio> or decodeAudioData) for the real thing.

export type Voice = 'cello' | 'bassoon';
/** [midi note, beats]; midi 0 is a rest. */
export type Notes = [number, number][];
export interface Part {
  voice: Voice;
  notes: Notes;
}
export interface Playback {
  stop(): void;
  done: Promise<void>;
}

let ctx: AudioContext | undefined;

function audio(): AudioContext {
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

const VOICES = {
  cello: { attack: 0.07, release: 0.18, cutoff: [500, 2200], q: 1.2, vibratoHz: 5.3, vibratoCents: 9, gain: 0.3, mix: [['sawtooth', 0], ['sawtooth', 5]] },
  bassoon: { attack: 0.04, release: 0.1, cutoff: [700, 1500], q: 4, vibratoHz: 4.8, vibratoCents: 6, gain: 0.34, mix: [['sawtooth', 0], ['square', -4]] },
} as const;

function note(a: AudioContext, out: AudioNode, voice: Voice, midi: number, start: number, dur: number) {
  const v = VOICES[voice];
  const amp = a.createGain();
  const filter = a.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.value = v.q;
  filter.frequency.setValueAtTime(v.cutoff[0], start);
  filter.frequency.linearRampToValueAtTime(v.cutoff[1], start + v.attack * 2);
  amp.gain.setValueAtTime(0, start);
  amp.gain.linearRampToValueAtTime(v.gain, start + v.attack);
  amp.gain.setValueAtTime(v.gain, start + Math.max(v.attack, dur - v.release));
  amp.gain.linearRampToValueAtTime(0, start + dur + 0.02);
  filter.connect(amp).connect(out);

  const lfo = a.createOscillator();
  const lfoGain = a.createGain();
  lfo.frequency.value = v.vibratoHz;
  lfoGain.gain.setValueAtTime(0, start);
  lfoGain.gain.linearRampToValueAtTime(v.vibratoCents, start + 0.35);
  lfo.connect(lfoGain);
  lfo.start(start);
  lfo.stop(start + dur + 0.05);

  for (const [type, detune] of v.mix) {
    const osc = a.createOscillator();
    osc.type = type;
    osc.frequency.value = hz(midi);
    osc.detune.value = detune;
    lfoGain.connect(osc.detune);
    osc.connect(filter);
    osc.start(start);
    osc.stop(start + dur + 0.05);
  }
}

/** Call from a click or touch handler so the browser lets sound start later (iOS Safari is strict). */
export function unlockAudio() {
  audio();
}

/** Plays the parts together. `onNote` fires when each note starts (for animation). */
export function play(parts: Part[], bpm: number, onNote?: (voice: Voice, midi: number) => void): Playback {
  const a = audio();
  const master = a.createGain();
  master.gain.value = 0.9;
  master.connect(a.destination);
  const beat = 60 / bpm;
  const t0 = a.currentTime + 0.05;
  const timers: number[] = [];
  let end = 0;

  for (const part of parts) {
    let t = 0;
    for (const [midi, beats] of part.notes) {
      const dur = beats * beat;
      if (midi > 0) {
        note(a, master, part.voice, midi, t0 + t, dur * 0.96);
        if (onNote) timers.push(window.setTimeout(() => onNote(part.voice, midi), (0.05 + t) * 1000));
      }
      t += dur;
    }
    end = Math.max(end, t);
  }

  let finish!: () => void;
  const done = new Promise<void>((resolve) => (finish = resolve));
  timers.push(window.setTimeout(finish, (end + 0.3) * 1000));

  return {
    done,
    stop() {
      timers.forEach(clearTimeout);
      master.gain.cancelScheduledValues(a.currentTime);
      master.gain.setTargetAtTime(0, a.currentTime, 0.04);
      window.setTimeout(() => master.disconnect(), 400);
      finish();
    },
  };
}

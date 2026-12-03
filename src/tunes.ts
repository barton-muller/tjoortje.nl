// What the musicians play: always the duet, Wagner's Bridal Chorus ("Daar komt de bruid").

import type { Part } from './audio';

// Bridal Chorus ("Treulich gefuehrt"), in C. Written from memory: only the opening (G C C C, G D B C) was
// checked against a source, so listen to it and fix the notes below if it is off. Each phrase: a one-beat
// pickup, then four beats. Bassoon takes the tune an octave lower than the usual piano key.
const [G3, B3, C4_, D4_] = [55, 59, 60, 62];
const BRIDE_A: [number, number][] = [[G3, 1], [C4_, 1.5], [C4_, 0.5], [C4_, 2]];
const BRIDE_B: [number, number][] = [[G3, 1], [D4_, 1.5], [B3, 0.5], [C4_, 2]];
const BRIDE_END: [number, number][] = [[G3, 1], [D4_, 1.5], [B3, 0.5], [C4_, 4]];
const HARMONY_A: [number, number][] = [[43, 1], [48, 1], [55, 1], [52, 1], [55, 1]];
const HARMONY_B: [number, number][] = [[43, 1], [43, 1], [50, 1], [47, 1], [48, 1]];
const HARMONY_END: [number, number][] = [[43, 1], [43, 1], [50, 1], [47, 1], [48, 3]];

export const duet: Part[] = [
  { voice: 'bassoon', notes: [...BRIDE_A, ...BRIDE_B, ...BRIDE_A, ...BRIDE_END] },
  { voice: 'cello', notes: [...HARMONY_A, ...HARMONY_B, ...HARMONY_A, ...HARMONY_END] },
];
export const DUET_BPM = 92;

// What the musicians play. Public-domain tunes: Beethoven's Ode to Joy (bassoon), the opening of
// Bach's first cello suite prelude (cello), and both together in the duet: Wagner's Bridal Chorus
// ("Daar komt de bruid").

import type { Part } from './audio';

const [C4, D4, E4, F4, G4] = [60, 62, 64, 65, 67];

const A = [[E4, 1], [E4, 1], [F4, 1], [G4, 1], [G4, 1], [F4, 1], [E4, 1], [D4, 1], [C4, 1], [C4, 1], [D4, 1], [E4, 1]] as [number, number][];
const ODE_2: [number, number][] = [...A, [D4, 1.5], [C4, 0.5], [C4, 2]];

export const bassoonSolo: Part = { voice: 'bassoon', notes: ODE_2 };

// One bar of the prelude: eight sixteenths, played twice per bar in the original.
const prelude = (a: number, b: number, c: number, d: number): [number, number][] =>
  [a, b, c, d, c, b, c, b].map((m) => [m, 0.25]);
const BACH_1 = prelude(43, 50, 59, 57); // G2 D3 B3 A3
const BACH_2 = prelude(43, 52, 60, 59); // G2 E3 C4 B3
export const celloSolo: Part = { voice: 'cello', notes: [...BACH_1, ...BACH_1, ...BACH_2, ...BACH_2, [43, 3]] };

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
export const BASSOON_BPM = 112;
export const CELLO_BPM = 76;

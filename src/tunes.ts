// What the musicians play. Public-domain tunes: Beethoven's Ode to Joy (bassoon), the opening of
// Bach's first cello suite prelude (cello), and both together (the duet).

import type { Part } from './audio';

const [C3, E3, G3] = [48, 52, 55];
const [G2, B2, D3] = [43, 47, 50];
const [C4, D4, E4, F4, G4] = [60, 62, 64, 65, 67];

const A = [[E4, 1], [E4, 1], [F4, 1], [G4, 1], [G4, 1], [F4, 1], [E4, 1], [D4, 1], [C4, 1], [C4, 1], [D4, 1], [E4, 1]] as [number, number][];
const ODE_1: [number, number][] = [...A, [E4, 1.5], [D4, 0.5], [D4, 2]];
const ODE_2: [number, number][] = [...A, [D4, 1.5], [C4, 0.5], [C4, 2]];

const arp = (root: number, third: number, fifth: number): [number, number][] =>
  [root, fifth, third, fifth, root, fifth, third, fifth].map((m) => [m, 0.5]);
const bar = (chord: 'C' | 'G') => (chord === 'C' ? arp(C3, E3, G3) : arp(G2, B2, D3));

export const bassoonSolo: Part = { voice: 'bassoon', notes: ODE_2 };

// One bar of the prelude: eight sixteenths, played twice per bar in the original.
const prelude = (a: number, b: number, c: number, d: number): [number, number][] =>
  [a, b, c, d, c, b, c, b].map((m) => [m, 0.25]);
const BACH_1 = prelude(43, 50, 59, 57); // G2 D3 B3 A3
const BACH_2 = prelude(43, 52, 60, 59); // G2 E3 C4 B3
export const celloSolo: Part = { voice: 'cello', notes: [...BACH_1, ...BACH_1, ...BACH_2, ...BACH_2, [43, 3]] };

export const duet: Part[] = [
  { voice: 'bassoon', notes: [...ODE_1, ...ODE_2] },
  {
    voice: 'cello',
    notes: [...bar('C'), ...bar('G'), ...bar('C'), ...bar('G'), ...bar('C'), ...bar('G'), ...bar('C'), [C3, 1], [G3, 1], [C3, 2]],
  },
];
export const DUET_BPM = 112;
export const BASSOON_BPM = 112;
export const CELLO_BPM = 76;

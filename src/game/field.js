// The competition: invented racers with split times derived from a reference run.
import { rng } from '../core/math.js';

const NAMES = [['Lukas Steinrieder', 'AUT'], ['Matteo Valdora', 'ITA'], ['Reto Zurbrand', 'SUI'], ['Henrik Aasdal', 'NOR'], ['Florian Achhorn', 'AUT'], ['Bastien Morcel', 'FRA'], ['Jonas Kaltbacher', 'GER'], ['Cole Hartwell', 'USA'], ['Urs Gmünder', 'SUI'], ['Davide Pradel', 'ITA'], ['Simon Gratzl', 'AUT'], ['Owen Tremblett', 'CAN'], ['Aleš Podgornik', 'SLO'], ['Nils Enqvist', 'SWE']];
export const FLAGS = { AUT: ['h', '#c8102e', '#fff', '#c8102e'], ITA: ['v', '#0a8a43', '#fff', '#c8102e'], SUI: ['x', '#d0141e', '#fff'], NOR: ['c', '#ba0c2f', '#fff', '#00205b'], FRA: ['v', '#0b3a92', '#fff', '#e1202d'], GER: ['h', '#111', '#d00', '#fc0'], USA: ['u', '#b31942', '#fff', '#0a3161'], CAN: ['v', '#d8162a', '#fff', '#d8162a'], SLO: ['h', '#fff', '#0b52a0', '#e1202d'], SWE: ['c', '#0a5aa6', '#fc0', '#fc0'] };
export function flagCSS(n) {
  const f = FLAGS[n]; if (!f) return '#888'; const [k, a, b, c] = f, g = (d) => `linear-gradient(${d},${a} 0 33.3%,${b} 33.3% 66.6%,${c} 66.6%)`;
  if (k === 'h') return g('180deg'); if (k === 'v') return g('90deg');
  if (k === 'x') return `linear-gradient(${b},${b}) 50% 50%/20% 62% no-repeat,linear-gradient(${b},${b}) 50% 50%/44% 28% no-repeat,${a}`;
  if (k === 'c') return `linear-gradient(${c},${c}) 36% 0/12% 100% no-repeat,linear-gradient(${c},${c}) 0 50%/100% 18% no-repeat,linear-gradient(${b},${b}) 34% 0/24% 100% no-repeat,linear-gradient(${b},${b}) 0 50%/100% 34% no-repeat,${a}`;
  return `linear-gradient(${c},${c}) 0 0/42% 54% no-repeat,repeating-linear-gradient(180deg,${a} 0 1.6px,${b} 1.6px 3.2px)`;
}

export function makeField(reference, seed) {
  const r = rng(seed), base = reference.time;
  const list = NAMES.map(([name, nat], i) => {
    const gap = 1.5 + i * 0.33 + (r() - 0.5) * 1.1, time = base + Math.max(0.9, gap);
    let acc = 0; const parts = [...reference.splits, base].map((t, k, a) => (t - (a[k - 1] || 0)) * (1 + (r() - 0.5) * 0.02)), sum = parts.reduce((x, y) => x + y, 0);
    const splits = parts.map((p) => (acc += p * time / sum)).slice(0, -1);
    return { name, nat, bib: 0, time, splits };
  });
  const bibs = Array.from({ length: 30 }, (_, i) => i + 1).sort(() => r() - 0.5); list.forEach((x, i) => { x.bib = bibs[i]; });
  return list.sort((a, b) => a.time - b.time);
}

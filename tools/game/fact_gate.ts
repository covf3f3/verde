/**
 * Verde · how many plays until dividing begins (M5f) [Sean 1/1, 4:05 PM: every multiplication fact first]. Made-up students on the real rules (facts.ts).
 *
 * Run:  npx tsx tools/game/fact_gate.ts
 */
import { divides, factCard, newFacts, recordFact, rule } from '../../src/game/facts';
import { rng } from '../../src/math/rng';

/** How sure each one is of a hidden fact: at first, a little more with every play of it, and at most. */
const KIDS: Record<string, [number, number, number]> = { 'knows most of them': [0.9, 0.02, 0.98], middling: [0.7, 0.04, 0.95], 'finds them hard': [0.45, 0.04, 0.9], 'finds them very hard': [0.4, 0.025, 0.85] };
for (const [name, [start, up, top]] of Object.entries(KIDS)) {
  const when: number[] = [], share: number[] = [];
  for (let s = 1; s <= 24; s++) {
    let l = newFacts(), at = 0, after = 0, divided = 0; const g = rng(s * 7919);
    for (let k = 1; k <= 4000 && after < 200; k++) {
      const c = factCard(l, s * 100003 + k), f = l.by[c.key], n = f ? f[2] + f[3] + f[4] + f[5] : 0; if (divides(l)) { at ||= k; after++; if (c.op === '÷') divided++; }
      const ok = g.chance(c.mode === 'echo' ? 0.96 : rule(c.key) ? 0.97 : Math.min(top, start + up * n - (c.op === '÷' ? 0.05 : 0))); l = recordFact(l, c, ok ? 'on' : 'flub', { at: ok ? undefined : 2, day: k });
    }
    when.push(at || 4000); share.push(divided / Math.max(1, after));
  }
  const mid = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1];
  console.log(`${name.padEnd(22)} dividing begins at play ${mid(when)} (${Math.min(...when)} to ${Math.max(...when)}), and then it's ${Math.round(mid(share) * 100)} in 100 plays`);
}

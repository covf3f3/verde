/**
 * Verde · the Show-me models: pictures of a problem drawn with the tools on the class's desks
 * (place value chart, hundredths grid, base-ten pieces, number line, area model, fraction bars).
 * Concrete first where a concept is introduced: base-ten pieces for whole-number places, the
 * hundredths grid for tenths and hundredths ("the grid stops at hundredths; thousandths go to the
 * chart"), and groups on grids for a whole number times a decimal.
 *
 * Every number on a model is computed exactly (math/rational). Pixel positions are drawing only.
 * With `hide`, the final answer is left as "?" (for 💡 help, which shows every step but the last).
 */
import { Q } from '../math/rational';
import type { Problem } from '../math/problem';
import { pieceNames } from '../math/words';
import { svgNumber } from './fracs';

export interface Model { svg: string; caption: string }

const INK = '#2a1d05', LINE = '#8a7a5a', HI = '#ffe28a', SHADE = '#5aa0e0', SHADE2 = '#f0a04b', PALE = '#fffdf5';
const PLACE: Record<number, string> = { 5: 'Hundred thousands', 4: 'Ten thousands', 3: 'Thousands', 2: 'Hundreds', 1: 'Tens', 0: 'Ones', [-1]: 'Tenths', [-2]: 'Hundredths', [-3]: 'Thousandths' };
const UNIT: Record<number, [string, string]> = { 5: ['hundred thousand', 'hundred thousands'], 4: ['ten thousand', 'ten thousands'], 3: ['thousand', 'thousands'], 2: ['hundred', 'hundreds'], 1: ['ten', 'tens'], 0: ['one', 'ones'], [-1]: ['tenth', 'tenths'], [-2]: ['hundredth', 'hundredths'], [-3]: ['thousandth', 'thousandths'] };
const unitName = (e: number, n: number) => UNIT[e][n === 1 ? 0 : 1];

const svgWrap = (w: number, h: number, body: string) =>
  `<svg viewBox="0 0 ${w} ${h}" width="${Math.ceil(w)}" height="${Math.ceil(h)}" class="msvg" aria-hidden="true"><rect width="${w}" height="${h}" fill="${PALE}"/>${body}</svg>`;
const txt = (x: number, y: number, s: string, size = 13, anchor = 'middle', extra = '') =>
  `<text x="${x}" y="${y}" font-size="${size}" text-anchor="${anchor}" class="mlabel" ${extra}>${s.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>`;

/** Digits by place: "7.05" → {0:'7', -1:'0', -2:'5'}. */
function digits(s: string): Map<number, string> {
  const [w, f = ''] = s.replace(/,/g, '').split('.');
  const out = new Map<number, string>();
  [...w].reverse().forEach((c, i) => out.set(i, c));
  [...f].forEach((c, i) => out.set(-(i + 1), c));
  return out;
}

/** Expanded-form parts: "6.41" → [6, 0.4, 0.01]; "14" → [10, 4]. */
function parts(s: string): Q[] {
  const out: Q[] = [];
  for (const [e, c] of [...digits(s)].sort((a, b) => b[0] - a[0])) {
    const d = Number(c);
    if (!d) continue;
    out.push(e >= 0 ? Q.int(d * 10 ** e) : Q.scaled(d, -e));
  }
  return out.length ? out : [Q.int(0)];
}

const dec = (q: Q) => q.toDecimal();

/* ---------------------------------------------------------------- the place value chart */

interface Row { cells: Map<number, string>; sign?: string; hi?: number[]; blank?: boolean; pad?: number }

function chart(rows: Row[], opts: { rule?: number; arrows?: { from: number; to: number; row: number }[]; extra?: number } = {}): { svg: string; w: number; h: number; colX: (e: number) => number } {
  const es = rows.flatMap((r) => [...r.cells.keys()]);
  const maxE = Math.max(0, ...es), minE = Math.min(0, ...es);
  const cw = 66, pw = 14, sw = 24, hh = 24, rh = 34;
  const cols: number[] = [];
  for (let e = maxE; e >= minE; e--) cols.push(e);
  const colX = (e: number) => sw + (maxE - e) * cw + (e < 0 ? pw : 0) + cw / 2;
  const w = sw + cols.length * cw + (minE < 0 ? pw : 0) + 6;
  const arrowGap = opts.arrows ? 26 : 0;
  const rowY = (i: number) => hh + i * rh + (opts.arrows && i > 0 ? arrowGap : 0) + (opts.rule !== undefined && i > opts.rule ? 8 : 0);
  const h = rowY(rows.length - 1) + rh + 4 + (opts.extra ?? 0);
  let s = '';
  for (const e of cols) {
    const x = colX(e);
    const name = PLACE[e] ?? '';
    s += `<rect x="${x - cw / 2}" y="2" width="${cw}" height="${hh - 2}" fill="#efe6cf" stroke="${LINE}"/>`
      + (name.includes(' ') ? txt(x, 11, name.split(' ')[0], 9) + txt(x, 21, name.split(' ')[1], 9) : txt(x, 17, name, 10.5));
  }
  rows.forEach((r, i) => {
    const y = rowY(i);
    for (const e of cols) {
      const x = colX(e), on = r.hi?.includes(e);
      s += `<rect x="${x - cw / 2}" y="${y}" width="${cw}" height="${rh}" fill="${on ? HI : '#fff'}" stroke="${on ? '#c98a00' : LINE}" stroke-width="${on ? 2.5 : 1}"/>`;
      const c = r.cells.get(e);
      // An empty decimal place inside the other numbers' places is worth zero: a light 0 shows it.
      if (!r.blank && c === undefined && r.pad !== undefined && e < 0 && e >= r.pad) s += txt(x, y + 24, '0', 20, 'middle', 'fill="#c4b48e"');
      if (r.blank) s += txt(x, y + 23, e <= Math.max(...r.cells.keys()) && e >= Math.min(...r.cells.keys()) ? '?' : '', 18, 'middle', 'fill="#b0a080"');
      else if (c !== undefined) s += txt(x, y + 24, c, 20, 'middle', 'font-weight="700"');
    }
    if (minE < 0) s += `<circle cx="${sw + (maxE + 1) * cw + pw / 2}" cy="${y + rh - 8}" r="3.2" fill="${INK}"/>`;
    if (r.sign) s += txt(sw / 2, y + 24, r.sign, 20, 'middle', 'font-weight="700"');
  });
  if (opts.rule !== undefined) {
    const y = rowY(opts.rule) + rh + 4;
    s += `<path d="M2 ${y}H${w - 4}" stroke="${INK}" stroke-width="2.5"/>`;
  }
  for (const a of opts.arrows ?? []) {
    const x1 = colX(a.from), x2 = colX(a.to), y1 = rowY(a.row) + rh + 2, y2 = rowY(a.row + 1) - 3;
    s += `<path d="M${x1} ${y1}C${x1} ${y1 + 14} ${x2} ${y2 - 14} ${x2} ${y2}" fill="none" stroke="#c0392b" stroke-width="2"/>`
      + `<path d="M${x2 - 4} ${y2 - 6}L${x2} ${y2}L${x2 + 4} ${y2 - 6}" fill="none" stroke="#c0392b" stroke-width="2"/>`;
  }
  return { svg: s, w, h, colX };
}

/* ---------------------------------------------------------------- concrete pieces */

/** One hundredths grid at (x, y), size `g`, with `n` hundredths shaded (columns first), each unit optionally colored. */
function grid(x: number, y: number, g: number, n: number, color: (k: number) => string = () => SHADE): string {
  const c = g / 10;
  let s = `<rect x="${x}" y="${y}" width="${g}" height="${g}" fill="#fff" stroke="${INK}" stroke-width="1.2"/>`;
  for (let k = 0; k < Math.min(100, n); k++) {
    const col = Math.floor(k / 10), row = k % 10;
    s += `<rect x="${(x + col * c).toFixed(1)}" y="${(y + row * c).toFixed(1)}" width="${c.toFixed(2)}" height="${c.toFixed(2)}" fill="${color(k)}"/>`;
  }
  for (let i = 1; i < 10; i++) {
    s += `<path d="M${(x + i * c).toFixed(1)} ${y}v${g}M${x} ${(y + i * c).toFixed(1)}h${g}" stroke="#7a8a9a" stroke-width="${i === 5 ? 0.9 : 0.5}"/>`;
  }
  return s;
}

/** `d` base-ten pieces for place `e` (0 ones, 1 tens, 2 hundreds, 3 thousands), in a row from (x, y). */
function blocks(x: number, y: number, e: number, d: number): { svg: string; w: number; h: number } {
  const u = 6;
  let s = '', w = 0, h = 0;
  for (let k = 0; k < d; k++) {
    if (e === 0) { s += `<rect x="${x + k * (u + 4)}" y="${y + 54}" width="${u}" height="${u}" fill="#f2c24e" stroke="${INK}"/>`; w = (k + 1) * (u + 4); h = 60; }
    if (e === 1) {
      const X = x + k * (u + 6);
      s += `<rect x="${X}" y="${y}" width="${u}" height="${u * 10}" fill="#f2c24e" stroke="${INK}"/>`;
      for (let i = 1; i < 10; i++) s += `<path d="M${X} ${y + i * u}h${u}" stroke="${INK}" stroke-width=".5"/>`;
      w = (k + 1) * (u + 6); h = 60;
    }
    if (e === 2) { const X = x + k * (u * 10 + 6); s += grid(X, y, u * 10, 100, () => '#f2c24e'); w = (k + 1) * (u * 10 + 6); h = 60; }
    if (e === 3) {
      const X = x + k * 58, f = 44, dpt = 12;
      s += `<path d="M${X} ${y + dpt}h${f}v${f}h${-f}z" fill="#f2c24e" stroke="${INK}"/><path d="M${X} ${y + dpt}l${dpt} ${-dpt}h${f}l${-dpt} ${dpt}z" fill="#f7d77e" stroke="${INK}"/>`
        + `<path d="M${X + f} ${y + dpt}l${dpt} ${-dpt}v${f}l${-dpt} ${dpt}z" fill="#d9a520" stroke="${INK}"/>`;
      for (let i = 1; i < 10; i++) s += `<path d="M${X + (i * f) / 10} ${y + dpt}v${f}M${X} ${y + dpt + (i * f) / 10}h${f}" stroke="${INK}" stroke-width=".35"/>`;
      w = (k + 1) * 58; h = f + dpt;
    }
  }
  return { svg: s, w, h };
}

/* ---------------------------------------------------------------- one picture per kind of problem */

function placeValue(p: Problem, hide: boolean): Model | null {
  const d = p.model.data as Record<string, unknown>;
  // Two numbers lined up: comparing (a, b) or adding and subtracting (a, b, op)
  if (typeof d.a === 'string' && typeof d.b === 'string' && d.op) {
    const ans = p.answer.value ? Q.fromJSON(p.answer.value) : null;
    const low = Math.min(0, ...digits(d.a).keys(), ...digits(d.b).keys());
    const rows: Row[] = [{ cells: digits(d.a), pad: low }, { cells: digits(d.b), sign: d.op === 'add' ? '+' : '−', pad: low }];
    if (ans) rows.push({ cells: digits(ans.toDecimal()), blank: hide });
    const c = chart(rows, { rule: 1 });
    return { svg: svgWrap(c.w, c.h, c.svg), caption: 'Line up the places. An empty place is worth zero.' };
  }
  if (typeof d.a === 'string' && typeof d.b === 'string' && p.skill === 'cmp') {
    const A = digits(d.a), B = digits(d.b);
    const all = [...new Set([...A.keys(), ...B.keys()])].sort((x, y) => y - x);
    const first = all.find((e) => (A.get(e) ?? '0') !== (B.get(e) ?? '0'));
    const low = Math.min(0, ...A.keys(), ...B.keys());
    const c = chart([{ cells: A, hi: first !== undefined ? [first] : [], pad: low }, { cells: B, hi: first !== undefined ? [first] : [], pad: low }], { extra: 0 });
    const places = Math.max(...[d.a, d.b].map((x) => (x.split('.')[1] ?? '').length));
    const [wa, fa = ''] = d.a.split('.'), [wb, fb = ''] = d.b.split('.');
    if (places > 2 || wa !== wb) {
      return { svg: svgWrap(c.w, c.h, c.svg), caption: places > 2 ? 'Line them up by place. The grid stops at hundredths, so the chart shows thousandths.' : 'Line them up by place, then compare from the left.' };
    }
    const g = 92, gy = c.h + 8, w = Math.max(c.w, 2 * g + 60 + 16), gx = (w - 2 * g - 60) / 2; // a chart of only ones and tenths is narrower than two grids
    const ha = Number((fa + '00').slice(0, 2)), hb = Number((fb + '00').slice(0, 2));
    const body = `<g transform="translate(${(w - c.w) / 2} 0)">${c.svg}</g>` + grid(gx, gy, g, ha) + grid(gx + g + 60, gy, g, hb)
      + txt(gx + g / 2, gy + g + 18, d.a, 15, 'middle', 'font-weight="700"') + txt(gx + g * 1.5 + 60, gy + g + 18, d.b, 15, 'middle', 'font-weight="700"');
    return { svg: svgWrap(w, gy + g + 26, body), caption: `Both have ${wa} ${wa === '1' ? 'one' : 'ones'}. Each grid shows the part after the point, in hundredths: ${ha} squares and ${hb} squares.` };
  }
  // Dividing whole numbers by units: 6,300 ÷ 9 is 63 hundreds ÷ 9
  if (typeof d.a === 'string' && typeof d.b === 'string') {
    const a = Number(d.a.replace(/,/g, '')), b = Number(d.b);
    let k = 0;
    for (let t = 0; t <= 3; t++) { const u = a / 10 ** t; if (Number.isInteger(u) && u % b === 0) k = t; }
    const units = a / 10 ** k, q = units / b;
    const c = chart([{ cells: digits(d.a), hi: [...digits(d.a).keys()].filter((e) => e >= k) }]);
    return { svg: svgWrap(c.w, c.h, c.svg), caption: `${Q.int(a).toDecimal()} is ${units} ${unitName(k, units)}. ${units} ${unitName(k, units)} ÷ ${b} = ${hide ? '?' : q} ${unitName(k, q)}${hide ? '.' : ` = ${Q.int(q * 10 ** k).toDecimal()}.`}` };
  }
  const number = String(d.number);
  // Times or divided by a power of ten: the digits move, the point stays
  if (typeof d.shift === 'number') {
    const k = d.shift, ans = Q.fromJSON(p.answer.value!);
    const from = digits(number), to = digits(ans.toDecimal());
    const arrows = [...from].filter(([, c]) => c !== '0' || from.size === 1).map(([e]) => ({ from: e, to: e + k, row: 0 }));
    const c = chart([{ cells: from }, { cells: to, blank: hide }], { arrows });
    const n = Math.abs(k);
    const size = Q.int(10 ** n).toDecimal();
    const caption = k > 0
      ? `× ${size}: every digit moves ${n} ${n === 1 ? 'place' : 'places'} left, one place for each ten. The point stays.`
      : `÷ ${size}: every digit moves ${n} ${n === 1 ? 'place' : 'places'} right, one place for each ten. The point stays.`;
    const pow = /10([²³])/.exec(p.ask);
    return { svg: svgWrap(c.w, c.h, c.svg), caption: pow ? `10${pow[1]} is ${Array(n).fill('10').join(' × ')}${hide ? '' : ` = ${size}`}. ${hide ? caption.replace(/^× [\d,]+: e/, 'E') : caption}` : caption };
  }
  const hi = (d.highlight as number[] | undefined) ?? [];
  const cells = digits(number);
  // The value of one digit: the chart, then the pieces it stands for
  if (hi.length === 1) {
    const e = hi[0], digit = Number(cells.get(e));
    const c = chart([{ cells, hi }]);
    const value = hide ? '?' : p.answer.display;
    const say = `${digit} ${unitName(e, digit)} = ${value}`;
    if (e >= 0) {
      const b = blocks(10, c.h + 10, e, digit);
      return { svg: svgWrap(Math.max(c.w, b.w + 20), c.h + b.h + 18, c.svg + b.svg), caption: `${say}. Base-ten pieces: ${digit} ${e === 3 ? 'cubes' : e === 2 ? 'flats' : e === 1 ? 'rods' : 'units'}.` };
    }
    if (e === -3) return { svg: svgWrap(c.w, c.h, c.svg), caption: `${say}. The grid stops at hundredths, so the chart shows thousandths.` };
    const g = 96;
    const body = c.svg + grid(14, c.h + 10, g, e === -1 ? digit * 10 : digit);
    return { svg: svgWrap(c.w, c.h + g + 16, body), caption: `${say}. On the grid: ${e === -1 ? `${digit} ${digit === 1 ? 'column' : 'columns'}` : `${digit} ${digit === 1 ? 'square' : 'squares'}`}.` };
  }
  // How many times as much: two places, an arrow between them
  if (hi.length === 2) {
    const [x, y] = hi, apart = Math.abs(x - y);
    const c = chart([{ cells, hi }], { extra: 34 });
    const x1 = c.colX(Math.min(x, y)), x2 = c.colX(Math.max(x, y)), ya = c.h - 18; // from the lower place to the higher one
    const label = hide ? '? times' : `× ${Q.int(10 ** apart).toDecimal()}`;
    const body = c.svg + `<path d="M${x1} ${ya}H${x2}" stroke="#c0392b" stroke-width="2.2"/><path d="M${x2 + 7} ${ya - 5}L${x2} ${ya}L${x2 + 7} ${ya + 5}" fill="none" stroke="#c0392b" stroke-width="2.2"/>`
      + `<rect x="${(x1 + x2) / 2 - 34}" y="${ya - 12}" width="68" height="22" rx="6" fill="#fff" stroke="#c0392b"/>` + txt((x1 + x2) / 2, ya + 4, label, 13, 'middle', 'font-weight="700" fill="#c0392b"');
    return { svg: svgWrap(c.w, c.h, body), caption: `The two digits are ${apart} ${apart === 1 ? 'place' : 'places'} apart. Each place to the left is worth 10 times as much.` };
  }
  // Reading a number: the chart, and the grid for the part after the point
  if (hide && p.spec.op === 'write') { const c = chart([{ cells, blank: true }]); return { svg: svgWrap(c.w, c.h, c.svg), caption: 'One digit goes in each place.' }; }
  if (hide) return null;
  const c = chart([{ cells }]);
  const frac = number.split('.')[1] ?? '';
  if (!frac || frac.length > 2) return { svg: svgWrap(c.w, c.h, c.svg), caption: frac.length > 2 ? 'The grid stops at hundredths, so the chart shows thousandths.' : 'Each digit sits in its place.' };
  const hs = Number((frac + '0').slice(0, 2)), g = 96;
  const body = c.svg + grid(14, c.h + 10, g, hs);
  const whole = number.split('.')[0];
  const cols = Math.floor(hs / 10), sq = hs % 10;
  return { svg: svgWrap(c.w, c.h + g + 16, body), caption: `${whole} and ${frac.length === 1 ? `${frac} ${frac === '1' ? 'tenth' : 'tenths'}` : `${hs} hundredths`}. On the grid: ${[cols ? `${cols} ${cols === 1 ? 'column' : 'columns'}` : '', sq ? `${sq} ${sq === 1 ? 'square' : 'squares'}` : ''].filter(Boolean).join(' and ')}.` };
}

/** Rounding and more-or-less: a number line. */
function numberLine(p: Problem, hide: boolean): Model {
  const d = p.model.data as Record<string, unknown>;
  const W = 460, H = 96, x0 = 30, x1 = W - 30, y = 56;
  if (typeof d.lo === 'string' && typeof d.hi === 'string' && typeof d.value === 'string') {
    const lo = Q.dec(d.lo), hi = Q.dec(d.hi), v = Q.dec(d.value);
    const pos = (q: Q) => x0 + (Number(q.sub(lo).toDecimal()) / Number(hi.sub(lo).toDecimal())) * (x1 - x0);
    const step = hi.sub(lo).div(Q.int(10)), mid = lo.add(hi).div(Q.int(2));
    let s = `<path d="M${x0 - 10} ${y}H${x1 + 10}" stroke="${INK}" stroke-width="2"/>`;
    for (let i = 0; i <= 10; i++) { const x = pos(lo.add(step.mul(Q.int(i)))); s += `<path d="M${x} ${y - (i === 5 ? 12 : 6)}v${i === 5 ? 24 : 12}" stroke="${INK}" stroke-width="${i === 5 ? 2.2 : 1.2}"/>`; }
    s += svgNumber(x0, y + 26, d.lo, 15) + svgNumber(x1, y + 26, d.hi, 15) + txt(pos(mid), y + 30, `${mid.toDecimal()} is halfway`, 11, 'middle', 'fill="#6a5a3a"');
    const vx = pos(v);
    s += `<circle cx="${vx}" cy="${y}" r="6" fill="#c0392b"/>` + txt(vx, y - 16, d.value, 15, 'middle', 'font-weight="700" fill="#c0392b"');
    const near = v.lt(mid) ? lo : hi;
    if (!hide) {
      const nx = pos(near);
      s += `<path d="M${vx} ${y - 30}Q${(vx + nx) / 2} ${y - 46} ${nx} ${y - 12}" fill="none" stroke="#2f6a22" stroke-width="2.2" stroke-dasharray="5 3"/>`;
    }
    const caption = `${d.value} is between ${d.lo} and ${d.hi}. ${hide ? 'Which one is it closer to? Check it against halfway.' : `It is closer to ${near.eq(Q.dec(d.hi)) ? d.hi : d.lo}, so it rounds to ${p.answer.display}.`}`;
    return { svg: svgWrap(W, H, s), caption };
  }
  // A plain number line with marks and values (dividing: more or less than the start?)
  const marks = (d.marks as string[]) ?? ['0', '1'], values = (d.values as string[]) ?? [];
  const toQ = (s: string) => Q.parse(s)!;
  const max = marks.map(toQ).reduce((a, b) => (a.gt(b) ? a : b));
  const pos = (q: Q) => x0 + (Number(q.toDecimal(0).replace(/,/g, '')) / Number(max.toDecimal().replace(/,/g, ''))) * (x1 - x0);
  let s = `<path d="M${x0 - 10} ${y}H${x1 + 10}" stroke="${INK}" stroke-width="2"/>`;
  for (const m of marks) { const x = pos(toQ(m)); s += `<path d="M${x} ${y - 8}v16" stroke="${INK}" stroke-width="1.6"/>` + svgNumber(x, y + 26, m, 14); }
  for (const v of values) { const x = pos(toQ(v)); s += `<circle cx="${x}" cy="${y}" r="6" fill="#c0392b"/>`; }
  return { svg: svgWrap(W, H, s), caption: 'Dividing by a number greater than 1 makes equal parts smaller than the start. Dividing by a number less than 1 counts how many small groups fit.' };
}

/**
 * Fractions against benchmarks: 0, 1/2, 1, 1 1/2, 2. With `hide`, the picture never marks the answer (M2o): one
 * fraction shows its equal parts to count, and a sum to estimate shows its two parts instead of the sum.
 */
function benchmarkLine(p: Problem, hide = false): Model {
  if (hide && p.rung === 1) return equalParts(p.spec.args[0]);
  const d = p.model.data as Record<string, unknown>;
  if (d.whole) return makeWhole(...(d.whole as [string, string, string]), hide);
  const marks = d.marks as string[], values = hide && p.rung === 3 ? p.spec.args.slice(0, 2) : d.values as string[];
  const W = 460, H = 120, x0 = 30, x1 = W - 30, y = 74;
  const val = (s: string) => { const q = Q.parse(s)!; return q.n / q.d; }; // drawing position only
  const max = Math.max(...marks.map(val));
  const pos = (s: string) => x0 + (val(s) / max) * (x1 - x0);
  let s = `<path d="M${x0 - 10} ${y}H${x1 + 10}" stroke="${INK}" stroke-width="2"/>`;
  for (const m of marks) { const x = pos(m); s += `<path d="M${x} ${y - 9}v18" stroke="${INK}" stroke-width="1.8"/>` + svgNumber(x, y + 28, m, 15); }
  // Labels spread apart so close values don't overlap; a dashed line joins each label to its dot.
  const order = values.map((v, i) => ({ v, i, x: pos(v) })).sort((a, b) => a.x - b.x);
  let lastX = -Infinity;
  for (const o of order) {
    const lx = Math.max(o.x, lastX + 40);
    lastX = lx;
    const ly = y - 34;
    s += `<path d="M${o.x} ${y}L${lx} ${ly + 16}" stroke="#c0392b" stroke-width="1.2" stroke-dasharray="3 2"/><circle cx="${o.x}" cy="${y}" r="5.5" fill="#c0392b"/>` + svgNumber(lx, ly, o.v, 14, 'mlabel red');
  }
  return { svg: svgWrap(W, H, s), caption: 'Check each fraction against the benchmarks: 0, one half and 1.' };
}

/**
 * One part more than 1/2 and one less (M5j): the bigger one as a bar that isn't full, with what it needs marked, and the other one under it, drawn to the same whole.
 * With `hide`, the second bar starts at 0, so the student compares it with the gap. Solved, it starts where the first one stops, and goes past the whole, or falls short.
 */
function makeWhole(hi: string, need: string, lo: string, hide: boolean): Model {
  const H0 = Q.parse(hi)!, L0 = Q.parse(lo)!, over = !hide && H0.add(L0).gt(Q.int(1)), W = 330, x0 = 48, w = over ? 190 : 264, bh = 36, y1 = 30, y2 = y1 + bh + 20;
  const at = (n: number, dd: number) => x0 + (w * n) / dd, gap = at(H0.n, H0.d), from = hide ? x0 : gap; // drawing positions only
  let s = svgNumber(22, y1 + bh / 2, hi, 19) + svgNumber(22, y2 + bh / 2, lo, 19);
  s += `<rect x="${x0}" y="${y1}" width="${gap - x0}" height="${bh}" fill="#f0a860"/><rect x="${gap}" y="${y1}" width="${x0 + w - gap}" height="${bh}" fill="#fff6dc" stroke="#c98a1a" stroke-width="2.4" stroke-dasharray="5 3"/>`;
  for (let k = 1; k < H0.d; k++) s += `<path d="M${at(k, H0.d)} ${y1}v${bh}" stroke="${INK}" stroke-width="1"/>`;
  s += `<rect x="${x0}" y="${y1}" width="${w}" height="${bh}" fill="none" stroke="${INK}" stroke-width="1.6"/><rect x="${(gap + x0 + w) / 2 - 10}" y="${y1 + 2}" width="20" height="${bh - 4}" fill="#fff6dc"/>` + svgNumber((gap + x0 + w) / 2, y1 + bh / 2, need, 16);
  s += `<rect x="${from}" y="${y2}" width="${(w * L0.n) / L0.d}" height="${bh}" fill="#8fb8ea"/>`;
  for (let k = hide ? 1 : 0; k <= (hide ? L0.d - 1 : L0.n); k++) s += `<path d="M${from + (w * k) / L0.d} ${y2}v${bh}" stroke="${INK}" stroke-width="1"/>`;
  s += hide ? `<rect x="${x0}" y="${y2}" width="${w}" height="${bh}" fill="none" stroke="${INK}" stroke-width="1.6"/>` : `<rect x="${from}" y="${y2}" width="${(w * L0.n) / L0.d}" height="${bh}" fill="none" stroke="${INK}" stroke-width="1.6"/><path d="M${gap} ${y1 + bh}V${y2}" stroke="${INK}" stroke-width="1.2" stroke-dasharray="3 3"/>`;
  s += `<path d="M${x0 + w} ${y1 - 12}V${y2 + bh + 8}" stroke="#c0392b" stroke-width="2"/>` + svgNumber(x0 + w, y1 - 19, '1', 18, 'mlabel red');
  return { svg: svgWrap(W, y2 + bh + 14, s), caption: hide ? `The light part is the ${need} that ${hi} still needs.` : `Put ${lo} where ${hi} stops: ${over ? 'it goes past 1 whole' : H0.add(L0).eq(Q.int(1)) ? 'it stops right at 1 whole' : 'it stops short of 1 whole'}.` };
}

/** The line from 0 to 1 cut into a fraction's equal parts, with one half marked and the fraction left to find. */
function equalParts(f: string): Model {
  const [n, d] = f.split('/').map(Number), W = 460, H = 96, x0 = 30, x1 = W - 30, y = 50, x = (k: number) => x0 + ((x1 - x0) * k) / d;
  let s = `<path d="M${x0 - 10} ${y}H${x1 + 10}" stroke="${INK}" stroke-width="2"/>`;
  for (let k = 0; k <= d; k++) s += `<path d="M${x(k)} ${y - 7}v14" stroke="${INK}" stroke-width="1.6"/>`;
  s += `<path d="M${(x0 + x1) / 2} ${y - 22}v30" stroke="#2f6a22" stroke-width="2.4" stroke-dasharray="4 3"/>` + svgNumber(x0, y + 28, '0', 15) + svgNumber(x1, y + 28, '1', 15) + svgNumber((x0 + x1) / 2, y + 28, '1/2', 15);
  return { svg: svgWrap(W, H, s), caption: `The line from 0 to 1 is cut into ${d} equal parts. Count ${n} ${n === 1 ? 'part' : 'parts'} from 0. Where does that land?` };
}

/** Multiplying: groups on hundredths grids for a whole number × a decimal under 1; otherwise the area model. */
function areaModel(p: Problem, hide: boolean): Model {
  const d = p.model.data as Record<string, string | string[]>;
  if (typeof d.dividend === 'string') return partialQuotients(p, hide);
  const a = Q.dec(d.a as string), b = Q.dec(d.b as string), ans = a.mul(b);
  if (a.isInt() && a.lt(Q.int(10)) && b.lt(Q.int(1))) {
    const n = a.n, places = b.places()!, units = Number(b.mul(Q.int(10 ** places)).toDecimal());
    const name = places === 1 ? 'tenths' : 'hundredths', one = places === 1 ? 'tenth' : 'hundredth';
    const g = 56, gap = 10, perRow = Math.min(n, 7), rows = Math.ceil(n / perRow);
    let s = '';
    for (let k = 0; k < n; k++) s += grid(10 + (k % perRow) * (g + gap), 10 + Math.floor(k / perRow) * (g + 22), g, places === 1 ? units * 10 : units, () => (k % 2 ? SHADE2 : SHADE));
    for (let k = 0; k < n; k++) s += txt(10 + (k % perRow) * (g + gap) + g / 2, 10 + Math.floor(k / perRow) * (g + 22) + g + 14, `${d.b}`, 11);
    const total = n * units;
    return {
      svg: svgWrap(20 + perRow * (g + gap), 14 + rows * (g + 22), s),
      caption: `${n} groups of ${units} ${units === 1 ? one : name} ${hide ? 'is ? ' + name : `is ${total} ${name} = ${ans.toDecimal()}`}.`,
    };
  }
  const rows = parts(d.a as string), cols = parts(d.b as string);
  const cw = 84, rh = 46, lx = 54, ty = 26;
  let s = '';
  cols.forEach((c, j) => { s += txt(lx + j * cw + cw / 2, 18, dec(c), 15, 'middle', 'font-weight="700"'); });
  rows.forEach((r, i) => {
    s += txt(lx - 8, ty + i * rh + rh / 2 + 5, dec(r), 15, 'end', 'font-weight="700"');
    cols.forEach((c, j) => {
      s += `<rect x="${lx + j * cw}" y="${ty + i * rh}" width="${cw}" height="${rh}" fill="${(i + j) % 2 ? '#eaf3fb' : '#fdf3d8'}" stroke="${INK}" stroke-width="1.5"/>`
        + txt(lx + j * cw + cw / 2, ty + i * rh + rh / 2 + 5, dec(r.mul(c)), 15);
    });
  });
  const pp = rows.flatMap((r) => cols.map((c) => dec(r.mul(c))));
  const W = lx + cols.length * cw + 12, H = ty + rows.length * rh + 8;
  return { svg: svgWrap(W, H, s), caption: `Partial products: ${pp.join(' + ')} = ${hide ? '?' : ans.toDecimal()}.` };
}

/** Dividing with partial quotients: the divisor down the side, the quotient's parts across the top. */
function partialQuotients(p: Problem, hide: boolean): Model {
  const d = p.model.data as Record<string, string | string[]>;
  const divisor = Q.dec(d.divisor as string), qs = (d.parts as string[]).map((x) => Q.dec(x));
  const cw = 96, rh = 52, lx = 46, ty = 28;
  let s = txt(lx - 10, ty + rh / 2 + 6, d.divisor as string, 16, 'end', 'font-weight="700"');
  qs.forEach((q, j) => {
    s += txt(lx + j * cw + cw / 2, 19, hide ? '?' : dec(q), 15, 'middle', 'font-weight="700"')
      + `<rect x="${lx + j * cw}" y="${ty}" width="${cw}" height="${rh}" fill="${j % 2 ? '#eaf3fb' : '#fdf3d8'}" stroke="${INK}" stroke-width="1.5"/>`
      + txt(lx + j * cw + cw / 2, ty + rh / 2 + 6, dec(divisor.mul(q)), 15);
  });
  const total = qs.reduce((a, b) => a.add(b), Q.int(0));
  return {
    svg: svgWrap(lx + qs.length * cw + 12, ty + rh + 8, s),
    caption: `${qs.map((q) => dec(divisor.mul(q))).join(' + ')} = ${d.dividend}. Each part ÷ ${d.divisor} goes on top. ${hide ? 'Add the parts on top.' : `${qs.map(dec).join(' + ')} = ${total.toDecimal()}.`}`,
  };
}

/** Dividing on hundredths grids: sharing into equal groups, or counting how many groups fit. */
function divideGrid(p: Problem, hide: boolean): Model {
  const d = p.model.data as Record<string, unknown>;
  const a = Q.dec(String(d.a)), b = Q.dec(String(d.b)), ans = Q.fromJSON(p.answer.value!);
  const hundredths = (a.places() ?? 0) > 1 || (b.places() ?? 0) > 1;
  const unitQ = hundredths ? Q.scaled(1, 2) : Q.scaled(1, 1);
  const n = Number(a.div(unitQ).toDecimal());
  const name = hundredths ? 'hundredths' : 'tenths';
  const COLORS = ['#5aa0e0', '#f0a04b', '#7fc96b', '#c98ad9', '#e0716a', '#4fc1b8', '#d9c34a', '#8a9be0', '#e08ab8'];
  const per = hundredths ? 1 : 10; // grid squares per unit
  const groupOf = d.share
    ? (k: number) => Math.floor(k / (n / Number(b.toDecimal())))
    : (k: number) => Math.floor(k / Number(b.div(unitQ).toDecimal()));
  const grids = Math.ceil(n / (100 / per)), g = 58, gap = 8, perRow = Math.min(grids, 6);
  let s = '';
  for (let G = 0; G < grids; G++) {
    const gx = 8 + (G % perRow) * (g + gap), gy = 8 + Math.floor(G / perRow) * (g + gap);
    const first = G * (100 / per), count = Math.min(100 / per, n - first);
    s += grid(gx, gy, g, count * per, (sq) => COLORS[groupOf(first + Math.floor(sq / per)) % COLORS.length]);
  }
  const W = 16 + perRow * (g + gap), H = 12 + Math.ceil(grids / perRow) * (g + gap);
  const caption = d.share
    ? `${n} ${name} shared into ${b.toDecimal()} equal groups (one color each): ${hide ? '?' : Number(ans.div(unitQ).toDecimal())} ${name} in each group${hide ? '.' : ` = ${ans.toDecimal()}.`}`
    : `${a.toDecimal()} is ${n} ${name}. Each group of ${b.toDecimal()} is ${Number(b.div(unitQ).toDecimal())} ${name} (one color each): ${hide ? '? groups' : `${ans.toDecimal()} groups`}.`;
  return { svg: svgWrap(W, H, s), caption };
}

/** Adding and subtracting fractions: bars split into pieces the same size, set up like column work. */
function fractionBars(p: Problem, hide: boolean): Model {
  const d = p.model.data as Record<string, unknown>;
  const L = Number(d.common), A = Q.parse(String(d.a))!, B = Q.parse(String(d.b))!;
  const ans = Q.fromJSON(p.answer.value!);
  const maxWhole = Math.min(9, Math.max(A.floor(), B.floor(), ans.floor()));
  const labelX = 46, wx = 92, lx = wx + maxWhole * 14 + (maxWhole ? 10 : 0), bw = 300, bh = 26, gap = 12;
  let s = '', y = 10;
  const bar = (q: Q, label: string, color: string, sign = '', blank = false) => {
    // A whole-number amount fills its last bar completely (1 = 6/6), so no bar is ever drawn empty.
    const exact = q.isInt() && q.gt(Q.int(0));
    const whole = exact ? q.floor() - 1 : q.floor(), frac = exact ? Q.int(1) : q.sub(Q.int(whole));
    let r = '';
    if (sign) r += txt(10, y + bh / 2 + 7, sign, 22, 'start', 'font-weight="700"');
    r += svgNumber(labelX, y + bh / 2, label, 15);
    for (let k = 0; k < Math.min(whole, 9); k++) r += `<rect x="${wx + k * 14}" y="${y + 5}" width="11" height="${bh - 10}" fill="${blank ? '#fff' : color}" stroke="${INK}"/>`;
    const filled = Number(frac.mul(Q.int(L)).toDecimal());
    const den = exact ? 1 : frac.d;
    r += `<rect x="${lx}" y="${y}" width="${bw}" height="${bh}" fill="#fff"/>`;
    if (!blank) r += `<rect x="${lx}" y="${y}" width="${(bw * filled) / L}" height="${bh}" fill="${color}"/>`;
    if (L <= 48) for (let k = 1; k < L; k++) {
      const strong = (k * den) % L === 0;
      r += `<path d="M${lx + (bw * k) / L} ${y}v${bh}" stroke="${INK}" stroke-width="${strong ? 1.6 : 0.6}" ${strong ? '' : 'stroke-dasharray="3 2"'}/>`;
    }
    r += `<rect x="${lx}" y="${y}" width="${bw}" height="${bh}" fill="none" stroke="${INK}" stroke-width="1.5"/>`;
    const renamed = blank ? '?' : `${whole ? whole + ' ' : ''}${filled}/${L}`;
    r += txt(lx + bw + 12, y + bh / 2 + 5, '=', 15, 'start') + svgNumber(lx + bw + 50, y + bh / 2, renamed, 15);
    y += bh + gap + 10;
    return r;
  };
  s += bar(A, String(d.a), SHADE);
  s += bar(B, String(d.b), SHADE2, d.op === 'add' ? '+' : '−');
  s += `<path d="M4 ${y - 8}H${lx + bw + 80}" stroke="${INK}" stroke-width="2"/>`;
  y += 2;
  s += bar(ans, hide ? '?' : ans.toMixed(), '#7fc96b', '', hide);
  const whole = maxWhole ? ' The small boxes are wholes.' : '';
  return { svg: svgWrap(lx + bw + 84, y - 4, s), caption: `Split every piece the same way: ${L} pieces in each whole. Then ${d.op === 'add' ? 'join' : 'take away'} pieces of the same size.${whole}` };
}

/** One color for each who shares, on their whole ones and on their piece of every leftover. */
const SHARER = ['#5aa0e0', '#f0a04b', '#7fc96b', '#c98ad9', '#e0716a', '#4fc1b8', '#d9c34a', '#8a9be0', '#e08ab8', '#a6c94f', '#c9a27a', '#7ab8c9'];

/**
 * Fair shares (NF.3), as in the Dec 14 lesson: everyone who shares has a column, whole ones first. Then each leftover
 * is a bar cut into as many pieces as there are sharers, one piece (one color) for each.
 */
function fairShares(p: Problem, hide: boolean): Model {
  const m = p.model.data as { form: string; a: number; d: number }, { a, d } = m, q = Math.floor(a / d), left = a - q * d;
  if (m.form !== 'share' || !left) return shareBars(m, hide);
  // The ones left over lie across the top, each cut into d pieces, and every piece hangs over the share it drops into.
  const W = 300, cw = Math.min(56, Math.floor(280 / d)), row = d * cw, x0 = (W - row) / 2, tw = cw - 6, th = 13, bh = Math.min(15, Math.floor(60 / left)), gap = 2;
  const top = 20 + left * (bh + gap) + 8, base = top + (q + 1) * (th + 3);
  let s = txt(W / 2, 14, q ? `${left} left over` : `${a} to share`, 13, 'middle', 'font-weight="700"');
  for (let j = 0; j < left; j++) for (let k = 0; k < d; k++) s += `<rect x="${x0 + k * cw}" y="${20 + j * (bh + gap)}" width="${cw}" height="${bh}" fill="${hide ? '#fff' : SHARER[k]}" stroke="${INK}"/>`;
  for (let k = 0; k < d; k++) {
    const x = x0 + k * cw + 3, y = base - (q + 1) * (th + 3);
    for (let j = 0; j < q; j++) s += `<rect x="${x}" y="${base - (j + 1) * (th + 3)}" width="${tw}" height="${th}" fill="${SHARER[k]}" stroke="${INK}"/>`;
    if (hide) s += txt(x + tw / 2, y + th - 1, '?', 14, 'middle', 'font-weight="700"');
    else s += `<rect x="${x}" y="${y}" width="${tw}" height="${th}" fill="#fff" stroke="${LINE}"/><rect x="${x}" y="${y}" width="${(tw * left) / d}" height="${th}" fill="${SHARER[k]}" stroke="${INK}"/>`;
    s += txt(x + tw / 2, base + 15, String(k + 1), 13);
  }
  s += `<path d="M${x0} ${base}h${row}" stroke="${INK}" stroke-width="2"/>`;
  const each = Q.of(a, d).toMixed(), cut = `cut into ${d} equal pieces, one for each`;
  return {
    svg: svgWrap(W, base + 22, s),
    caption: `${d} share, so ${d} columns. ${q ? `Whole ones first: ${q} each. ${left === 1 ? 'The 1 left over is' : `Each of the ${left} left over is`} ${cut}.` : `Each of the ${a} is ${cut}.`} ${hide ? 'How much does each column get?' : `Each column gets ${left}/${d}${q ? ` more. That’s ${each} each` : ''}.`}`,
  };
}

/** The class's bar model for sharing: the total on top, the equal shares below. */
function shareBars(m: { form: string; a: number; d: number }, hide: boolean): Model {
  const { a, d, form } = m, W = 380, x0 = 8, h = 28, each = Q.of(a, d).toMixed(), some = form === 'who' && hide ? 3 : d, w = form === 'who' && hide ? 92 : W / d;
  let s = `<rect x="${x0}" y="8" width="${W}" height="${h}" fill="${HI}" stroke="${INK}" stroke-width="1.5"/>${txt(x0 + W / 2, 27, form === 'what' && hide ? '?' : String(a), 16, 'middle', 'font-weight="700"')}`;
  for (let k = 0; k < some; k++) {
    s += `<rect x="${x0 + k * w}" y="${8 + h}" width="${w}" height="${h + 8}" fill="${SHARER[k]}" stroke="${INK}" stroke-width="1.2"/>`;
    s += form === 'share' ? txt(x0 + (k + 0.5) * w, 34 + h, hide ? '?' : each, 14, 'middle', 'font-weight="700"') : svgNumber(x0 + (k + 0.5) * w, 8 + h + 18, each, d > 8 && !(form === 'who' && hide) ? 10 : 12);
  }
  if (some < d) s += txt(x0 + 3 * w + (W - 3 * w) / 2, 34 + h, '… how many shares?', 13);
  const caption = form === 'share' ? `The bar on top is all ${a}. It’s cut into ${d} equal shares. ${hide ? 'How many in each?' : `Each share is ${each}.`}`
    : form === 'who' ? `The bar on top is the ${a} being shared. Each share is ${each}. ${hide ? 'How many shares fit?' : `${d} shares fit.`}`
      : `There are ${d} equal shares, and each one is ${each}. ${hide ? 'How much is that in all?' : `Together that’s ${a}.`}`;
  return { svg: svgWrap(W + 16, 2 * h + 24, s), caption };
}

/* ---- multiplying by a fraction, and area with fractional sides (NF.4, M3c) */

/** Wholes cut into b pieces, t of each shaded: groups of a fraction, a fraction of each whole, or a strip of squares. Worked out, every whole's worth of pieces gets its own color. */
function pieceBars(p: Problem, hide: boolean): Model {
  const { n, t, b, groups, row } = p.model.data as { n: number; t: number; b: number; groups?: boolean; row?: boolean }, f = `${t}/${b}`, many = pieceNames(b)[n * t === 1 ? 0 : 1], ans = Q.fromJSON(p.answer.value!).toMixed();
  const colors = (what: string) => (n * t < b ? `That’s less than 1 ${what}: ${ans}.` : (n * t) % b ? `Each color makes 1 ${what}, and the last one is part of a ${what}: ${ans}.` : `Each color makes 1 ${what}: ${ans} in all.`);
  const across = row ? n : Math.min(n, n > 12 ? 6 : n > 6 ? Math.ceil(n / 2) : n), down = Math.ceil(n / across), w = row ? Math.min(64, Math.floor(400 / n)) : 62, hh = row ? w : 24, gx = row ? 0 : 10, gy = 12;
  let s = '', piece = 0;
  for (let k = 0; k < n; k++) {
    const x = 6 + (k % across) * (w + gx), y = 6 + Math.floor(k / across) * (hh + gy);
    for (let j = 0; j < b; j++) {
      const on = j < t, color = on ? (hide ? SHARER[0] : SHARER[Math.floor(piece / b) % SHARER.length]) : '#fff';
      if (on) piece++;
      s += row ? `<rect class="lay" style="--i:${piece}" x="${x}" y="${y + hh - ((j + 1) * hh) / b}" width="${w}" height="${hh / b}" fill="${color}" stroke="${on ? INK : LINE}" stroke-width=".8"/>`
        : `<rect x="${x + (j * w) / b}" y="${y}" width="${w / b}" height="${hh}" fill="${color}" stroke="${on ? INK : LINE}" stroke-width=".8"/>`;
    }
    s += `<rect x="${x}" y="${y}" width="${w}" height="${hh}" fill="none" stroke="${INK}" stroke-width="1.6"/>`;
  }
  const total = `${n} × ${t} = ${n * t} ${many}`, ask = hide ? `Every ${b} ${pieceNames(b)[1]} make 1 whole. How many wholes is that?` : colors('whole');
  return { svg: svgWrap(12 + across * (w + gx) - gx, 6 + down * (hh + gy) - gy + 6, s), caption: row ? `${n} squares in a row, with ${f} of each one covered: ${n} × ${t} = ${n * t} strips. ${hide ? `Every ${b} strips make 1 square. How many squares is that?` : colors('square')}` : `${groups ? `${n} groups of ${f}` : `${f} of each of the ${n}`}: ${total}. ${ask}` };
}

/** The class's bar model: the whole group, cut into as many parts as the bottom number, with the top number of them taken. */
function partBar(p: Problem, hide: boolean): Model {
  const { n, t, b } = p.model.data as { n: number; t: number; b: number }, W = 380, x0 = 8, hh = 30, w = W / b, each = n / b;
  let s = `<rect x="${x0}" y="8" width="${W}" height="${hh}" fill="${HI}" stroke="${INK}" stroke-width="1.5"/>${txt(x0 + W / 2, 28, String(n), 16, 'middle', 'font-weight="700"')}`;
  for (let k = 0; k < b; k++) s += `<rect x="${x0 + k * w}" y="${8 + hh}" width="${w}" height="${hh + 8}" fill="${k < t ? SHARER[2] : '#fff'}" stroke="${INK}" stroke-width="1.2"/>${txt(x0 + (k + 0.5) * w, 34 + hh, hide ? '?' : String(each), 15, 'middle', 'font-weight="700"')}`;
  const y = 2 * hh + 22;
  s += `<path d="M${x0 + 1} ${y}v7h${t * w - 2}v-7" fill="none" stroke="${INK}" stroke-width="1.6"/>` + svgNumber(x0 + (t * w) / 2, y + 24, hide ? `${t}/${b}` : `${t} × ${each} = ${n * t / b}`, 14);
  return { svg: svgWrap(W + 16, y + 46, s), caption: `The bar on top is all ${n}. It’s cut into ${b} equal parts, and ${t} of them ${t === 1 ? 'is' : 'are'} green. ${hide ? 'How many in each part? How many in the green ones?' : `Each part is ${each}, so the green ones are ${t} × ${each} = ${n * t / b}.`}` };
}

/** A 1 by 1 square cut into rows and columns: the shaded tiles are the product. A side longer than 1 runs into the next square. */
function tileSquares(p: Problem, hide: boolean): Model {
  const { s: S, m, t: T, b, part } = p.model.data as { s: number; m: number; t: number; b: number; part?: boolean }, whole = m * b, top = S * T;
  const sq = S > m || T > b ? 108 : part ? 120 : 138, down = Math.ceil(S / m), over = Math.ceil(T / b), tw = sq / b, th = sq / m, x0 = 46, y0 = 34;
  let s = '', i = 0;
  for (let r = 0; r < down * m; r++) for (let c = 0; c < over * b; c++) {
    const on = r < S && c < T, half = part && c < T;
    s += `<rect ${on ? `class="lay" style="--i:${i++}" ` : ''}x="${(x0 + c * tw).toFixed(2)}" y="${(y0 + r * th).toFixed(2)}" width="${tw.toFixed(2)}" height="${th.toFixed(2)}" fill="${on ? SHARER[1] : half ? '#fde3c4' : '#fff'}" stroke="${on ? INK : LINE}" stroke-width=".8"/>`;
  }
  for (let r = 0; r < down; r++) for (let c = 0; c < over; c++) s += `<rect x="${x0 + c * sq}" y="${y0 + r * sq}" width="${sq}" height="${sq}" fill="none" stroke="${INK}" stroke-width="2"/>`;
  s += svgNumber(x0 + (T * tw) / 2, 17, `${T}/${b}`, 14) + svgNumber(22, y0 + (S * th) / 2, `${S}/${m}`, 14);
  const W = x0 + over * sq + 10, H = y0 + down * sq + 8, made = Q.of(top, whole).toMixed(), out = `${top}/${whole}${made === `${top}/${whole}` ? '' : ` = ${made}`}`;
  const squares = down * over > 1 ? 'Each big square is 1 by 1' : 'The big square is 1 whole';
  return { svg: svgWrap(Math.max(W, 210), H, W < 210 ? `<g transform="translate(${(210 - W) / 2} 0)">${s}</g>` : s),
    caption: part ? hide ? `Dark: ${S}/${m} of the ${T}/${b}. How much of the square is that?` : `Light: ${T}/${b} of the square. Dark: ${S}/${m} of the light part. That’s ${top} of the ${whole} pieces: ${out}.`
      : `${squares}: ${m} × ${b} = ${whole} tiles. ${hide ? (top === 1 ? 'Just 1 is colored. How much of the square is that?' : 'How many tiles are colored?') : `${top} ${top === 1 ? 'tile is' : 'tiles are'} colored: ${out}.`}` };
}

/** Mixed-number sides: the class's area model, whole parts and fraction parts. */
function areaParts(p: Problem, hide: boolean): Model {
  const d = p.model.data as { w: number; f: string; v: number; g: string }, rows = [String(d.w), d.f], cols = [String(d.v), d.g], cw = 118, rh = 50, lx = 46, ty = 34, val = (x: string) => Q.parse(x)!;
  let s = '';
  cols.forEach((c, j) => { s += svgNumber(lx + j * cw + cw / 2, 17, c, 15); });
  rows.forEach((r, i) => {
    s += svgNumber(lx - 20, ty + i * rh + rh / 2, r, 15);
    cols.forEach((c, j) => { s += `<rect class="lay" style="--i:${4 * (i * 2 + j)}" x="${lx + j * cw}" y="${ty + i * rh}" width="${cw}" height="${rh}" fill="${(i + j) % 2 ? '#eaf3fb' : '#fdf3d8'}" stroke="${INK}" stroke-width="1.5"/>` + svgNumber(lx + j * cw + cw / 2, ty + i * rh + rh / 2, val(r).mul(val(c)).toMixed(), 15); });
  });
  const pp = rows.flatMap((r) => cols.map((c) => val(r).mul(val(c)).toMixed()));
  return { svg: svgWrap(lx + 2 * cw + 12, ty + 2 * rh + 8, s), caption: `Partial products: ${pp.join(' + ')} = ${hide ? '?' : Q.fromJSON(p.answer.value!).toMixed()}.` };
}

/** The class flowchart's colors for the four operations, on its bar models and in the hints. */
export const OP_COLOR: Record<string, string> = { '+': '#ff9a76', '−': '#b3abff', '×': '#ffe27a', '÷': '#86ead9' };

/**
 * Fraction stories (KY.5.NF.6) and dividing with unit fractions (KY.5.NF.7), as the bar models under Ms. Bohman's flowchart:
 * the TOTAL on top, the parts below, and a ? for what the story asks [Sean 12/24: "help students connect back to
 * Ms. Bohman's flowchart"].
 */
function storyBars(p: Problem, hide: boolean): Model {
  const { form, a, b } = p.model.data as { form: string; a: string; b: string }, A = Q.parse(a)!, B = Q.parse(b)!, W = 304, x0 = 8, h = 34, h2 = 37, ans = p.sort ? '' : Q.fromJSON(p.answer.value!).toMixed(), size = (q: Q) => q.n / q.d;
  const box = (x: number, y: number, w: number, hh: number, fill: string, label = '', at = 15, thin = false) => `<rect x="${x.toFixed(1)}" y="${y}" width="${w.toFixed(1)}" height="${hh}" fill="${fill}" stroke="${INK}" stroke-width="${thin ? 0.8 : 1.4}"/>` + (label === '?' ? txt(x + w / 2, y + hh / 2 + 7, '?', 20, 'middle', 'font-weight="700"') : label ? svgNumber(x + w / 2, y + hh / 2, label, at) : '');
  const done = (s: string, hh: number, caption: string): Model => ({ svg: svgWrap(W + 2 * x0, hh, s), caption }), f = (q: Q) => q.toFraction();
  /** The top bar, with its name inside at the left, and the parts' row under it. */
  const y0 = 8, y1 = y0 + h, H = y1 + h2 + 8, top = (name: string, label: string) => box(x0, y0, W, h, '#fff', label, label.includes('/') ? 15 : 17) + txt(x0 + 8, y0 + 22, name, 14, 'start', 'font-weight="700"');
  /** For a top bar in pieces: its name and size over a bracket, and then the bars start lower. */
  const z0 = 42, z1 = z0 + h, Z = z1 + h2 + 8, over = (name: string, label: string) => txt(x0 + W / 2 + (label ? 4 : 0), 22, name, 14, label ? 'end' : 'middle', 'font-weight="700"') + (label ? svgNumber(x0 + W / 2 + 10 + (label.includes(' ') ? 14 : 8), 17, label, 15) : '') + `<path d="M${x0 + 1} ${z0 - 2}v-6h${W - 2}v6" fill="none" stroke="${INK}" stroke-width="1.6"/>`;
  if (form === 'add' || form === 'sub') {
    const c = OP_COLOR[form === 'add' ? '+' : '−'], whole = form === 'add' ? A.add(B) : A, first = form === 'add' ? A : B, w = Math.min(W - 40, Math.max(40, (W * size(first)) / size(whole)));
    return form === 'add' ? done(top('TOTAL', hide ? '?' : ans) + box(x0, y1, w, h2, c, a) + box(x0 + w, y1, W - w, h2, c, b), H, hide ? 'The bar on top is the TOTAL. How long is it?' : `The two parts, ${a} and ${b}, make the TOTAL: ${ans}.`)
      : done(top('TOTAL', a) + box(x0, y1, w, h2, c, b) + box(x0 + w, y1, W - w, h2, c, hide ? '?' : ans), H, hide ? `The TOTAL is ${a}, and one part is ${b}. How much is the other part?` : `The TOTAL is ${a}. One part is ${b}, and the other is ${ans}.`);
  }
  if (form === 'groups' || form === 'each') { // so many groups, and the last one can be part of a group
    const n = A.floor(), part = A.sub(Q.int(n)), g = W / size(A), c = OP_COLOR['×'];
    let s = top('TOTAL', hide ? '?' : ans);
    for (let k = 0; k < n; k++) s += box(x0 + k * g, y1, g, h2, c, g < 34 && k ? '' : b, g < 34 ? 11 : 14);
    if (part.n) s += box(x0 + n * g, y1, g * size(part), h2, c) + svgNumber(x0 + W - 84, y1 + h2 + 25, f(part), 15) + txt(x0 + W, y1 + h2 + 30, 'of a group', 14, 'end') + `<path d="M${(x0 + n * g + 1).toFixed(1)} ${y1 + h2 + 4}v5h${(g * size(part) - 2).toFixed(1)}v-5" fill="none" stroke="${INK}" stroke-width="1.4"/>`;
    return done(s, H + (part.n ? 34 : 0), `${part.n ? `${n} whole ${n === 1 ? 'group' : 'groups'} of ${b}, then just ${f(part)} of a group.` : `${n} equal groups of ${b}.`} ${hide ? 'How much is the TOTAL?' : `The TOTAL is ${ans}.`}`);
  }
  if (form === 'of') {
    const s0 = A.n, m = A.d, c = OP_COLOR['×'], pale = '#fff6d8';
    if (B.n < B.d) { // part of a fraction: the whole unit, cut into its pieces
      const cells = B.d, t = B.n, cw = W / cells, even = t % m === 0, cut = even ? 1 : m, gray = '#e9e3d2';
      let s = box(x0, y0, W, h, '#fff') + txt(x0 + W / 2, y0 + 22, '1 whole', 14, 'middle', 'font-weight="700"');
      for (let k = 0; k < cells; k++) for (let j = 0; j < cut; j++) s += box(x0 + k * cw + (j * cw) / cut, y1, cw / cut, h2, k >= t ? gray : (even ? k < (t / m) * s0 : j < s0) ? c : pale, '', 12, true);
      for (let k = 0; k < cells; k++) s += box(x0 + k * cw, y1, cw, h2, 'none');
      s += `<path d="M${x0 + 1} ${y1 + h2 + 4}v6h${t * cw - 2}v-6" fill="none" stroke="${INK}" stroke-width="1.6"/>` + txt(x0 + (t * cw) / 2 - 3, y1 + h2 + 29, 'All of it:', 14, 'end') + svgNumber(x0 + (t * cw) / 2 + 10, y1 + h2 + 25, b, 15);
      return done(s, y1 + h2 + 44, `Yellow is ${a} of it. ${hide ? 'How much of 1 whole is that?' : `That’s ${ans} of 1 whole.`}`);
    }
    const parts = B.isInt() ? [B] : [Q.int(B.floor()), B.sub(Q.int(B.floor()))], two = parts.length > 1, gap = two ? 14 : 0, w0 = two ? Math.min(W - 90, Math.max(110, ((W - gap) * size(parts[0])) / size(B))) : W, ya = two ? z0 : y0;
    let s = two ? over('All of it:', b) : '', x = x0;
    parts.forEach((q, i) => {
      const w = i ? W - gap - w0 : w0, each = q.div(Q.int(m));
      s += two ? box(x, ya, w, h, '#fff', q.toMixed(), 15) : top('All of it', q.toMixed());
      for (let k = 0; k < m; k++) s += box(x + (k * w) / m, ya + h, w / m, h2, k < s0 ? c : pale, hide ? '' : each.toMixed(), w / m < 26 ? 10 : 13);
      x += w + gap;
    });
    return done(s, two ? Z : H, `Yellow is ${a} of it. ${hide ? 'How much is that?' : `That’s ${ans}.`}`);
  }
  const teal = OP_COLOR['÷'];
  if (form === 'fit' || form === 'size') { // whole ones on top, the pieces below
    const n = size(A), k = form === 'fit' ? n * B.d : size(B), w = W / n, pw = W / k, per = k / n, show = form === 'fit' && hide ? per : k, piece = form === 'fit' ? b : hide ? '?' : ans;
    let s = over('TOTAL:', a);
    for (let j = 0; j < n; j++) s += box(x0 + j * w, z0, w, h, '#fff', '1');
    for (let j = 0; j < show; j++) s += box(x0 + j * pw, z1, pw, h2, teal, pw > 15 || (!j && pw > 11) ? piece : '', pw > 24 ? 13 : 9, true);
    if (show < k) for (let j = 1; j < n; j++) s += txt(x0 + (j + 0.5) * w, z1 + 25, '…', 22);
    for (let j = 0; j <= n; j++) s += `<path d="M${(x0 + j * w).toFixed(1)} ${z1}v${h2}" stroke="${INK}" stroke-width="2"/>`;
    return done(s, Z, form === 'fit' ? `${per} pieces of ${b} fit in 1 whole. ${hide ? `How many fit in all ${a}?` : `In all ${a}, that’s ${k}.`}` : `${a} whole ones, cut into ${b} equal pieces. ${hide ? 'How much of 1 whole is just 1 piece?' : `1 whole makes ${per} pieces, so each piece is ${ans}.`}`);
  }
  if (form === 'deal') { // the whole thing, with just one piece of it to share
    const d = A.d, n = size(B), cw = W / d;
    let s = over('1 whole', '');
    for (let k = 0; k < d; k++) s += box(x0 + k * cw, z0, cw, h, k ? '#fff' : teal, k && cw < 30 ? '' : a, cw < 26 ? 10 : 14);
    for (let k = 0; k < (hide ? 1 : d); k++) for (let j = 0; j < n; j++) s += box(x0 + k * cw + (j * cw) / n, z1, cw / n, h2, k || j ? (k ? '#fff' : '#d9f8f2') : teal, '', 10, true);
    for (let k = 0; k < d; k++) s += box(x0 + k * cw, z1, cw, h2, 'none');
    return done(s, Z, `The TOTAL to share is just ${a}, cut into ${b} equal shares. ${hide ? 'How many pieces that small would make 1 whole?' : `The whole makes ${d} × ${n} = ${d * n} pieces that small, so each share is ${ans}.`}`);
  }
  if (form === 'start') {
    const n = size(A), w = W / n;
    let s = top('TOTAL', hide ? '?' : ans);
    for (let k = 0; k < n; k++) s += box(x0 + k * w, y1, w, h2, teal, b, w < 26 ? 10 : 14);
    return done(s, H, `${n} equal shares of ${b}. ${hide ? 'How much was the TOTAL they shared?' : `The TOTAL they shared was ${ans}.`}`);
  }
  // Three pictures, one for each choice: which one looks like the story?
  const n = size(A), d = B.d, rh = 32, gap = 12, bw = 226, bx = 86, says = [`${a} ÷ ${b}`, `${b} ÷ ${a}`, `${a} × ${b}`];
  let s = '';
  says.forEach((_, k) => {
    const y = 8 + k * (rh + gap), one = bw / n, q = k < 2;
    s += k === 1 ? svgNumber(18, y + rh / 2, b, 16) + txt(34, y + 22, `÷ ${a}`, 16, 'start') : txt(42, y + 22, `${a} ${q ? '÷' : '×'}`, 16, 'end') + svgNumber(56, y + rh / 2, b, 16);
    if (k === 0) { for (let j = 0; j < n * d; j++) s += box(bx + (j * one) / d, y, one / d, rh, teal, '', 9, true); for (let j = 0; j < n; j++) s += box(bx + j * one, y, one, rh, 'none'); }
    else if (k === 1) { for (let j = 0; j < d; j++) s += box(bx + (j * bw) / d, y, bw / d, rh, j ? '#fff' : '#9fd0ff'); for (let j = 0; j < n; j++) s += box(bx + (j * bw) / d / n, y, bw / d / n, rh, 'none', '', 9, true); }
    else { const w = Math.min(one - 4, 34); for (let j = 0; j < n; j++) s += box(bx + j * one, y + 3, w, rh - 6, OP_COLOR['×'], w > 16 ? b : '', 11); }
  });
  return { svg: svgWrap(bx + bw + 8, 3 * (rh + gap) + 4, s), caption: `Top: ${a} whole ones cut into pieces. Middle: one piece cut into ${a} shares. Bottom: ${a} pieces to put together.` };
}

/** Less, the same, more: the lanes' colors, on the card and in the picture. */
export const LANE_COLOR = ['#5aa0e0', '#d9c34a', '#f0a04b'];
/**
 * Scaling (KY.5.NF.5): bars that stretch or shrink. For 💡, the numbers in front against 1 whole; solved, the answers against
 * the number they started from. Each bar starts at that number's length and moves to its own (`.stretching`, on clock time).
 */
function stretchBars(p: Problem, hide: boolean): Model {
  const { base, fronts, back } = p.model.data as { base: string; fronts: string[]; back?: number[] }, W = 344, x0 = 80, one = 108, bh = 19, gap = 9, most = 2.35, y0 = 38;
  const rows = (back && !hide ? back.map((k) => fronts[k]) : fronts).map((s) => ({ s, q: Q.parse(s)! })), H = y0 + (rows.length + 1) * (bh + gap) + 2;
  const len = (q: Q): number => Math.min(most, q.n / q.d) * one; // where it's drawn; nothing a student reads comes from this
  let s = svgNumber(x0 - 34, y0 + bh / 2, hide ? '1' : base, 16) + `<rect x="${x0}" y="${y0}" width="${one}" height="${bh}" fill="#efe6cf" stroke="${INK}" stroke-width="1.4"/>`;
  rows.forEach(({ s: f, q }, i) => {
    const y = y0 + (i + 1) * (bh + gap), w = len(q), lane = q.lt(Q.int(1)) ? 0 : q.gt(Q.int(1)) ? 2 : 1, long = q.n / q.d > most;
    s += hide ? svgNumber(x0 - 34, y + bh / 2, f, 16) : svgNumber(x0 - 55, y + bh / 2, f, 16) + (base.includes('/') ? txt(x0 - 31, y + 15, '×', 15) + svgNumber(x0 - 14, y + bh / 2, base, 16) : txt(x0 - 35, y + 15, `× ${base}`, 15, 'start'));
    s += `<rect class="stretchbar" style="--from:${(one / w).toFixed(3)};--i:${i}" x="${x0}" y="${y}" width="${w.toFixed(1)}" height="${bh}" fill="${LANE_COLOR[lane]}" stroke="${INK}" stroke-width="1.2"/>`;
    if (long) s += `<path d="M${x0 + w - 16} ${y - 2}l5 ${bh + 4}M${x0 + w - 10} ${y - 2}l5 ${bh + 4}" stroke="${PALE}" stroke-width="3"/>`; // too long to draw: a break in the bar
  });
  s += `<path d="M${x0 + one} ${y0 - 14}V${H - 4}" stroke="${INK}" stroke-width="2" stroke-dasharray="5 4"/>` + svgNumber(x0 + one, 12, hide ? '1' : base, 14);
  return { svg: svgWrap(W, H, s), caption: hide ? 'Which numbers stop short of 1? Which go past it?' : `The dashed line is ${base}. A bar that stops short of it is less than ${base}, and a bar that goes past it is more.` };
}

/** The picture for a problem, or null when there isn't one (or it would be the answer itself). */
export function modelFor(p: Problem, hide = false): Model | null {
  try {
    switch (p.model.kind) {
      case 'place-value-chart': return placeValue(p, hide);
      case 'number-line': return numberLine(p, hide);
      case 'benchmark-line': return benchmarkLine(p, hide);
      case 'area-model': return areaModel(p, hide);
      case 'hundredths-grid': return divideGrid(p, hide);
      case 'fraction-bars': return fractionBars(p, hide);
      case 'fair-shares': return fairShares(p, hide);
      case 'piece-bars': return pieceBars(p, hide);
      case 'part-bar': return partBar(p, hide);
      case 'tiles': return tileSquares(p, hide);
      case 'area-parts': return areaParts(p, hide);
      case 'stretch-bars': return stretchBars(p, hide);
      case 'story-bars': return storyBars(p, hide);
      default: return null;
    }
  } catch {
    return null; // a picture must never stop the math
  }
}

#!/usr/bin/env python3
"""
Verde math verifier: an independent re-solve of every generated problem.

Written separately from the TypeScript engine, in another language, with its own exact arithmetic
(Python's fractions and decimal modules) and its own number names. It checks:
  - every answer, from the problem's machine-readable spec
  - every wrong choice is actually wrong, distinct, and tagged with a known misconception
  - each rung stays inside its own limits (the ladder means something)
  - no Unit 3 EOU item appears
  - no banned phrasing, filler praise, or floating-point artifacts
  - read-aloud: every spoken string is words only
Usage: python3 tools/verify/verify_math.py tools/verify/out/problems.json
"""
import json
import re
import sys
from collections import Counter, defaultdict
from decimal import Decimal, ROUND_HALF_UP
from fractions import Fraction as F

# ---------------------------------------------------------------- parsing (independent of rational.ts)

def num(s):
    s = s.strip().replace(',', '')
    m = re.fullmatch(r'(\d+) (\d+)/(\d+)', s)
    if m:
        return int(m[1]) + F(int(m[2]), int(m[3]))
    m = re.fullmatch(r'(\d+)/(\d+)', s)
    if m:
        return F(int(m[1]), int(m[2]))
    m = re.fullmatch(r'\d+(\.\d+)?', s)
    if m:
        return F(Decimal(s))
    raise ValueError(f'not a number: {s!r}')

def js(s):  # "n/d" from the engine
    n, d = s.split('/')
    return F(int(n), int(d))

def places(s):
    s = s.replace(',', '')
    return len(s.split('.')[1]) if '.' in s else 0

# ---------------------------------------------------------------- number names (independent of words.ts)

SMALL = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split()
TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety']

def words_int(n):
    if n == 0:
        return 'zero'
    out = []
    for size, name in ((10**6, 'million'), (1000, 'thousand'), (1, '')):
        chunk = (n // size) % 1000
        if not chunk:
            continue
        h, r = divmod(chunk, 100)
        part = []
        if h:
            part.append(SMALL[h] + ' hundred')
        if r:
            part.append(SMALL[r] if r < 20 else TENS[r // 10] + ('-' + SMALL[r % 10] if r % 10 else ''))
        out.append(' '.join(part) + (' ' + name if name else ''))
    return ' '.join(out)

PLACE_NAMES = {1: 'tenth', 2: 'hundredth', 3: 'thousandth', 4: 'ten-thousandth'}

def words_dec(s):
    s = s.replace(',', '')
    if '.' not in s:
        return words_int(int(s))
    w, f = s.split('.')
    k = len(f)
    fn = int(f)
    frac = f'{words_int(fn)} {PLACE_NAMES[k]}' + ('' if fn == 1 else 's')
    return frac if int(w) == 0 else f'{words_int(int(w))} and {frac}'

def parse_words(t):
    """A number from its name, worked out on its own (not from words.ts): 'fifteen and four hundredths' is 15.04."""
    def whole(ws):
        total = part = 0
        for w in ws:
            if w == 'hundred': part *= 100
            elif w == 'thousand': total += part * 1000; part = 0
            elif '-' in w: a_, b_ = w.split('-'); part += TENS.index(a_) * 10 + SMALL.index(b_)
            elif w in TENS[2:]: part += TENS.index(w) * 10
            else: part += SMALL.index(w)
        return total + part
    left, _, right = t.rpartition(' and ')
    *n, place = right.split()
    k = next(k for k, name in PLACE_NAMES.items() if place.rstrip('s') == name)
    return (F(whole(left.split())) if left else F(0)) + F(whole(n), 10 ** k)

def expanded(s):
    s = s.replace(',', '')
    w, f = (s.split('.') + [''])[:2]
    parts = [d + '0' * (len(w) - 1 - i) for i, d in enumerate(w) if d != '0']
    parts += ['0.' + '0' * i + d for i, d in enumerate(f) if d != '0']
    return ' + '.join('{:,}'.format(int(p)) if '.' not in p else p for p in parts)

# ---------------------------------------------------------------- the solver, op by op

def solve(spec):
    op, a = spec['op'], spec['args']
    if op in ('add', 'sub', 'mul', 'div'):
        x, y = num(a[0]), num(a[1])
        return {'add': x + y, 'sub': x - y, 'mul': x * y, 'div': x / y}[op]
    if op == 'pow10':
        return F(10 ** int(a[0]))
    if op == 'digit-value':
        s, t = a[0], a[1]
        whole, _, frac = s.partition('.')
        hits = [(len(whole) - 1 - i) for i, c in enumerate(whole) if c == t] + [-(i + 1) for i, c in enumerate(frac) if c == t]
        assert len(hits) == 1, f'digit {t} appears {len(hits)} times in {s}'
        return int(t) * F(10) ** hits[0]
    if op == 'digit-ratio':
        s, eL, eR, how = a[0], int(a[1]), int(a[2]), a[3]
        whole, _, frac = s.partition('.')
        def digit(e):
            return whole[len(whole) - 1 - e] if e >= 0 else frac[-e - 1]
        assert digit(eL) == digit(eR), f'{s}: places {eL} and {eR} hold different digits'
        r = F(10) ** (eL - eR)
        return r if how == 'times' else 1 / r
    if op == 'round':
        q = Decimal(1).scaleb(-int(a[1]))
        return F(Decimal(a[0]).quantize(q, rounding=ROUND_HALF_UP))
    if op == 'write':
        return parse_words(a[0])
    if op == 'words':
        return words_dec(a[0])
    if op == 'expanded':
        return expanded(a[0])
    if op == 'compare':
        x, y = Decimal(a[0]), Decimal(a[1])
        if x == y:
            return 'equal'
        want_greater = a[2] == 'greater'
        return 'A' if (x > y) == want_greater else 'B'
    if op == 'vs-half':
        f = num(a[0])
        return 'more' if f > F(1, 2) else 'less' if f < F(1, 2) else 'same'
    if op == 'sum-vs-one':
        s = num(a[0]) + num(a[1])
        return 'more' if s > 1 else 'less' if s < 1 else 'same'
    if op == 'nearest-benchmark':
        s = num(a[0]) + num(a[1])
        marks = [F(1, 2), F(1), F(3, 2), F(2)]
        d = sorted((abs(s - m), m) for m in marks)
        assert d[1][0] - d[0][0] > F(1, 13), f'{s}: nearest benchmark is not clearly nearest'
        def about(f):  # each part's own benchmark, clearly nearest (1/4 and 3/4 sit halfway)
            g = sorted((abs(f - m), m) for m in (F(0), F(1, 2), F(1)))
            assert g[1][0] - g[0][0] > F(1, 9), f'{f} is not clearly near 0, 1/2 or 1'
            return g[0][1]
        assert about(num(a[0])) + about(num(a[1])) == d[0][1], f'{a[0]} + {a[1]}: the estimates do not add up to the answer'
        return d[0][1]
    if op == 'div-size':
        x, y = num(a[0]), num(a[1])
        q = x / y
        return 'more' if q > x else 'less' if q < x else 'same'
    if op == 'claim':
        return 'reasonable' if num(a[0]) + num(a[1]) == js(a[2]) else 'unreasonable'
    raise ValueError(f'unknown op {op}')

# ---------------------------------------------------------------- independent statements of the rules

EOU = [('div', '7', '4'), ('div', '14', '5'), ('div', '10', '8'), ('mul', '2/3', '10/9'), ('mul', '1/4', '2/3'),
       ('mul', '3/5', '5/5'), ('mul', '3/5', '7/4'), ('mul', '3/5', '4/7'), ('mul', '3/5', '9/10'), ('mul', '2 3/5', '1/2'),
       ('mul', '3/4', '2/3'), ('mul', '0.5', '34'), ('mul', '1', '34'), ('div', '5', '1/4'), ('div', '2', '1/10'),
       ('div', '1/2', '3'), ('div', '1/3', '1/18'), ('div', '1/18', '1/3'), ('mul', '2.5', '4.36'), ('div', '3.6', '0.6'),
       ('mul', '6', '9.7'), ('div', '4.8', '0.8'), ('add', '13.5', '25.7'), ('div', '39.2', '4')]
EOU_SET = set()
for op, x, y in EOU:
    EOU_SET.add((op, num(x), num(y)))
    if op in ('add', 'mul'):
        EOU_SET.add((op, num(y), num(x)))

BANNED = [r'add(ing)? (a )?zeros?', r'move the decimal', r'count(ing)? the decimal places', r'decimal places',
          r'\bexcellent\b', r'\bperfect\b', r'\bamazing\b', r'\bawesome\b', r'great job', r'good job', r'\bsmart\b', r'\bgenius\b']
ARTIFACTS = r'\d\.\d*0{6,}\d|\d\.\d*9{6,}|NaN|undefined|\[object|Infinity|e[+-]\d'

def rung_rules(p):
    """Each rung stays inside its own limits. Returns a list of complaints."""
    s, r, a = p['skill'], p['rung'], p['spec']['args']
    bad = []
    if s == 'cmp':
        pa, pb = places(a[0]), places(a[1])
        if r == 1 and (pa, pb) != (1, 1): bad.append('rung 1 compares tenths only')
        if r == 2 and (pa, pb) != (2, 2): bad.append('rung 2 compares hundredths of the same length')
        if r in (3, 4) and sorted((pa, pb)) != [1, 2]: bad.append('rungs 3-4 compare tenths with hundredths')
        if r == 5 and max(pa, pb) != 3: bad.append('rung 5 includes thousandths')
        if max(pa, pb) > 3: bad.append('NBT.3 stops at thousandths')
    if s == 'round':
        p_ = int(a[1])
        want = {1: 0, 2: 1, 3: 2}.get(r)
        if want is not None and p_ != want: bad.append(f'rung {r} rounds to the wrong place')
        if r == 4 and a[0].replace(',', '').split('.')[1][p_ - 1] != '9': bad.append('rung 4 must round up through a 9')
    if s == 'addsub':
        pa, pb = places(a[0]), places(a[1])
        x, y = num(a[0]), num(a[1])
        if r in (1, 2) and (pa, pb) != (1, 1): bad.append('rungs 1-2 use tenths')
        if r in (1, 2):
            ta, tb = int(a[0].split('.')[1]), int(a[1].split('.')[1])
            regroup = ta + tb >= 10 if p['spec']['op'] == 'add' else ta < tb
            if regroup != (r == 2): bad.append('rung 1 has no regrouping, rung 2 always regroups')
        if r == 3 and (pa, pb) != (2, 2): bad.append('rung 3 uses hundredths of the same length')
        if r == 4 and pa == pb: bad.append('rung 4 mixes lengths')
        if r == 5 and (pa != 0 or p['spec']['op'] != 'sub'): bad.append('rung 5 is a whole number minus a decimal')
        if max(pa, pb) > 2: bad.append('NBT.7 stays within hundredths')
    if s == 'mulw':
        x, y = a[0], a[1]
        ans = solve(p['spec'])
        if (ans * 100).denominator != 1: bad.append('NBT.7 products stay within hundredths')
        if r in (1, 2, 3) and not re.fullmatch(r'[2-9]', x): bad.append('rungs 1-3 use a one-digit whole number')
        if r == 1 and not re.fullmatch(r'0\.[1-9]', y): bad.append('rung 1 is times tenths')
        if r == 2 and not re.fullmatch(r'0\.\d[1-9]', y): bad.append('rung 2 is times hundredths')
        if r == 3 and num(y) < 1: bad.append('rung 3 has ones in the decimal')
        if r == 4 and not re.fullmatch(r'[1-4][1-9]', x): bad.append('rung 4 uses a two-digit whole number')
        if r == 5 and ('.' not in x or '.' not in y): bad.append('rung 5 is decimal times decimal')
    if s == 'divd':
        if p['spec']['op'] == 'div-size':
            if r != 5: bad.append('the more-or-less question belongs to rung 5')
            if num(a[1]) == 1: bad.append('never divide by 1 in the more-or-less question')
        else:
            x, y = num(a[0]), num(a[1])
            q = x / y
            if (q * 100).denominator != 1 or (x * 100).denominator != 1 or (y * 100).denominator != 1:
                bad.append('NBT.7 division stays within hundredths')
            whole_divisor = y.denominator == 1 and 2 <= y <= 9
            if r in (1, 2, 3) and not whole_divisor: bad.append('rungs 1-3 divide by a one-digit whole number')
            if r == 1 and not (x.denominator == 1 and x % 10 == 0 and q.denominator == 1 and q % 10 == 0):
                bad.append('rung 1 is tens or hundreds shared by a whole number')
            if r == 2:
                k = places(a[0])
                n = x * 10 ** k
                if k == 0 or (n / y).denominator != 1 or not (1 <= n / y <= 9):
                    bad.append('rung 2 is one basic fact in tenths or hundredths')
            if r == 3:
                digits = [c for c in a[0].replace(',', '') if c.isdigit()]
                zero_inside = int(q * 10) % 10 == 0 and (q * 100) % 10 != 0
                if all(int(c) % int(y) == 0 for c in digits) and not zero_inside:
                    bad.append('rung 3 needs regrouping or a zero in the quotient')
                if x >= 10: bad.append('rung 3 dividends stay under 10')
            if r in (4, 5):
                if not (y < 1 and q.denominator == 1 and q > x): bad.append('rungs 4-5 divide by a decimal less than 1, a whole number of groups')
            if r == 4 and places(a[0]) > places(a[1]): bad.append('rung 4 keeps both numbers in the same place')
            if r == 5 and not (places(a[1]) == 2 and places(a[0]) < 2): bad.append('rung 5 goes across places (hundredths into tenths or ones)')
            if r == 5 and (x > 4 or (y >= F(1, 10) and q > 12)): bad.append('rung 5 keeps the numbers small')
    if s == 'fadd':
        def parts(t):
            m = re.fullmatch(r'(?:(\d+) )?(\d+)/(\d+)', t)
            return int(m[1] or 0), int(m[2]), int(m[3])
        w1, n1, d1 = parts(a[0]); w2, n2, d2 = parts(a[1])
        if r == 1 and d1 != d2: bad.append('rung 1 has same denominators')
        if r == 2 and (d1 == d2 or (d1 % d2 and d2 % d1)): bad.append('rung 2: one denominator a multiple of the other')
        if r == 3 and (d1 % d2 == 0 or d2 % d1 == 0): bad.append('rung 3: unrelated denominators')
        if r <= 3 and (w1 or w2): bad.append('rungs 1-3 have no whole numbers')
        if r >= 4 and not (w1 and w2): bad.append('rungs 4-5 use mixed numbers')
        fr = F(n1, d1) + F(n2, d2) if p['spec']['op'] == 'add' else F(n1, d1) - F(n2, d2)
        if r == 4 and not (0 <= fr < 1): bad.append('rung 4 needs no regrouping')
        if r == 5 and 0 <= fr < 1: bad.append('rung 5 needs regrouping')
        if max(d1, d2) > 12: bad.append('denominators stay within 2-12 (Learning Commons component)')
    if s == 'read' and p['spec']['op'] == 'write':
        if places(p['answer']['display']) != {1: 1, 2: 2, 4: 3}.get(r): bad.append(f'rung {r} writes the wrong number of places')
    elif s == 'read' and places(a[0]) > 3: bad.append('NBT.3 stops at thousandths')
    # What the realm asks (M2l): the story keeps the problem's own numbers, and the price or the strength is near what it should be.
    if 'story' in p:
        for x in (a if s in ('addsub', 'fadd') else a[:1] if s in ('round', 'cmp', 'fest', 'pv') else []):
            if x not in p['story'].replace(',', ''): bad.append(f'the story leaves out {x}: {p["story"]}')
        w = p.get('event')
        if w:  # M2n: the story asks the question, with both of its numbers, and its first step names the right operation
            op, asks = p['spec']['op'], 'ask' in w
            if asks != (s in ('addsub', 'mulw', 'fadd', 'p10', 'divd') and p['entry'] != 'choice'): bad.append('a computing problem asks its question in words, and the others keep their own')
            if asks and not re.search(r'\?”?$', p['story']): bad.append(f'the story does not end by asking: {p["story"]}')
            if len(p['story']) > 170: bad.append(f'the story is too long: {p["story"]}')
            flat = p['story'].replace(',', '')
            for x in (a[:2] if s in ('mulw', 'divd') else a[:1] if s == 'p10' and op != 'pow10' else []):
                if x not in flat: bad.append(f'the story leaves out {x}: {p["story"]}')
            if s == 'p10':
                ten = p['ask'].split(' ')[0 if op == 'pow10' else 2]
                if ten not in p['story']: bad.append(f'the story leaves out {ten}: {p["story"]}')
            kinds, name = {'add': (('join',), '+ Add:'), 'sub': (('part', 'compare'), '− Subtract:'), 'mul': (('groups', 'area'), '× Multiply:'), 'div': (('split',), '÷ Divide:')}.get(op, ((), ''))
            if asks and kinds:
                sign, verb = name.split(' ')
                if w.get('kind') not in kinds: bad.append(f'{w.get("kind")} is not a story for {op}')
                if sign not in w['setup'] or verb not in w['setup']: bad.append(f'the first step names a different operation: {w["setup"]}')
                if any(sign2 in w['setup'] for sign2 in '+−×÷' if sign2 != sign): bad.append(f'the first step names two operations: {w["setup"]}')
        near = p.get('near')
        if near and abs(js(near['got']) - js(near['want'])) > F(near['within']): bad.append(f'{near["got"]} is too far from {near["want"]}')
    return bad

# ---------------------------------------------------------------- run

def fits(p, m, v):
    """Does the wrong answer v really come from the idea m? Worked out here from the problem alone, not from
    the engine's code, because the teacher view shows a student's answer under this name. None: no rule here."""
    op, a = p['spec']['op'], p['spec']['args']
    def dig(s): return s.replace(',', '').replace('.', '')
    def cols(f):  # work place by place, with no regrouping
        k = max(places(a[0]), places(a[1]))
        x, y = [str(int(num(s) * 10 ** k)) for s in a[:2]]
        n = max(len(x), len(y)); x, y = x.zfill(n), y.zfill(n)
        return F(int(''.join(str(f(int(c), int(d))) for c, d in zip(x, y))), 10 ** k)
    def frac(s):  # "2 3/4" -> whole, top, bottom
        w, _, f = s.rpartition(' ')
        t, _, b = f.partition('/')
        return int(w or 0), int(t), int(b)
    if m == 'story-operation':  # what any other operation gives with the story's two numbers
        def value(t): return (lambda w, n, d: w + F(n, d))(*frac(t)) if '/' in t else num(t)
        x, y = value(a[0]), value(a[1])
        gives = {'add': [x + y], 'sub': [abs(x - y)], 'mul': [x * y], 'div': [x / y, y / x]}
        right = {'add': x + y, 'sub': x - y, 'mul': x * y, 'div': x / y}[op]
        return v != right and any(v in vals for k, vals in gives.items() if k != op)
    if op in ('add', 'sub', 'mul', 'div'):
        x, y = num(a[0]), num(a[1])
        if m == 'wrong-operation': return v == (abs(x - y) if op == 'add' else x + y)
        if m == 'times-as-add': return v == x + y
        if m == 'ignore-point' and op in ('add', 'sub'): return v == int(dig(a[0])) + (1 if op == 'add' else -1) * int(dig(a[1]))
        if m == 'ignore-point' and op == 'mul': return v == int(dig(a[0])) * int(dig(a[1])) or v == int(dig(a[0])) * y
        if m in ('point-misplaced', 'short-shift', 'long-shift', 'extra-zeros', 'quotient-place') and v:
            right = x * y if op == 'mul' else x / y
            r = v / right
            return r != 1 and any(r == F(10) ** k for k in range(-4, 5))
        if m == 'wrong-direction': return v == (x / y if op == 'mul' else x * y)
        if m == 'append-zeros': return v == x
        if m == 'exponent-times': return y > 0 and any(y == 10 ** k and v == x * 10 * k for k in (2, 3))
    if op in ('add', 'sub') and '/' in a[0] + a[1]:
        (w1, n1, d1), (w2, n2, d2) = frac(a[0]), frac(a[1])
        s = 1 if op == 'add' else -1
        W, top = w1 + s * w2, n1 + s * n2
        if m == 'add-across': return v == W + F(top, d1 + s * d2)
        if m == 'subtract-tops-add-bottoms': return op == 'sub' and v == W + F(top, d1 + d2)
        if m == 'keep-one-denominator': return v in (W + F(top, d1), W + F(top, d2))
        if m == 'multiply-bottoms-only': return any(v == W + F(top, d) for d in (d1 * d2, d1 * d2 // __import__('math').gcd(d1, d2)))
        if m == 'denominators-cancel': return v == W + top
        if m == 'wholes-only': return v in (W, W + F(n1, d1), abs(F(n1, d1) + s * F(n2, d2)))
        if m == 'fraction-smaller-from-larger': return v == W + F(n2, d2) - F(n1, d1)
    elif op in ('add', 'sub'):
        x, y, k = num(a[0]), num(a[1]), max(places(a[0]), places(a[1]))
        if m == 'smaller-from-larger': return op == 'sub' and v == cols(lambda c, d: abs(c - d))
        if m == 'borrow-skip': return op == 'sub' and v == x - y + 1 and x % 1 < y % 1
        if m == 'whole-minus-decimal': return op == 'sub' and v == x - int(y) + y % 1
        if m == 'right-align':
            u, w = [F(int(dig(s)), 10 ** k) for s in a[:2]]
            return v == (u + w if op == 'add' else abs(u - w))
        if m == 'regroup-skip':
            parts = int((x % 1 + y % 1) * 10 ** k)
            return op == 'add' and (v == cols(lambda c, d: (c + d) % 10) or v == int(x) + int(y) + F(parts, 10 ** (k + 1)))
    if op == 'mul':
        x, y = num(a[0]), num(a[1])
        def by_place(s):
            w, _, f = s.replace(',', '').partition('.')
            return [q for q in [F(int(c) * 10 ** (len(w) - 1 - i)) for i, c in enumerate(w)] + [F(int(c), 10 ** (i + 1)) for i, c in enumerate(f)] if q]
        prods = [i * j for i in by_place(a[0]) for j in by_place(a[1])]
        if m == 'partial-missing': return v in prods or v in [x * y - q for q in prods] or v == x * int(y) + y % 1
        if m == 'parts-separately': return v == int(x) * int(y) + (x % 1) * (y % 1)
    if op == 'round':
        x, q = num(a[0]), int(a[1])
        u = F(1, 10 ** q)
        lo = (x // u) * u
        near = lambda z, k: F(int(z * 10 ** k + F(1, 2)), 10 ** k)
        if m == 'truncate': return v == lo
        if m == 'always-up': return v == lo + u
        if m == 'round-down-less': return v == lo - u and near(x, q) == lo
        if m == 'round-both-parts': return v == near(x, 0) + near(x, q) - int(x)
        if m == 'round-wrong-place': return v == x or any(v == near(x, k) for k in (0, 1, 2) if k != q)
        if m == 'double-round': return v == near(near(x, q + 1), q)
        if m == 'nine-no-carry': return v == F(int(lo * 10 ** q) // 10 * 10, 10 ** q)
    if op == 'digit-value':
        t = int(a[1])
        if m == 'face-value': return v == t
        if m == 'ths-mixup': return v == t / solve(p['spec']) * t
        if m == 'place-shift': return v / solve(p['spec']) in (10, F(1, 10)) or v == t * 10
    return None


def pin_faults(p):
    """Work out a number line (M2o) again from the problem alone: its ends, its spots, and every sentence about the pins."""
    out, a, skill = [], p['spec']['args'], p['skill']
    pin = p['pin']
    vals = [num(a[0])] if skill == 'round' or (skill == 'fest' and p['rung'] == 1) else [num(a[0]), num(a[1])] if skill == 'cmp' else [num(a[0]) + num(a[1])]
    if pin is None:  # only a pair too close to tell apart by eye (under 3 hundredths of the line), or a sum of 2 or more
        far = skill == 'cmp' and abs(vals[0] - vals[1]) >= F(3, 100) and int(vals[0]) == int(vals[1])
        return ['no number line'] if skill == 'round' or far or (skill == 'fest' and vals[0] < 2) else []
    lo, hi = js(pin['lo']), js(pin['hi'])
    if [num(x) for x in pin['ends']] != [lo, hi]:
        out.append(f"line ends {pin['ends']} are not {lo} to {hi}")
    if [js(t['v']) for t in pin['targets']] != vals or [num(t['exact']) for t in pin['targets']] != vals:
        out.append(f"the spots {pin['targets']} are not {[str(v) for v in vals]}")
    if not all(lo <= v <= hi for v in vals):
        out.append('a spot is off the line')
    if skill == 'round':  # one place bigger than the place asked for, so the ends are not the two numbers to choose between
        size = F(10) / 10 ** int(a[1])
        if hi - lo != size or lo % size != 0:
            out.append(f'rounding to {a[1]} places sits on {lo} to {hi}')
    if skill == 'fest' and (lo, hi) != ((0, 1) if p['rung'] == 1 else (0, 2)):
        out.append(f'an estimate sits on {lo} to {hi}')
    ms = [js(m['v']) for m in pin['marks']]
    if [num(m['label']) for m in pin['marks']] != ms or ms[0] != lo or ms[-1] != hi or len({y - x for x, y in zip(ms, ms[1:])}) != 1:
        out.append(f"marks are not equal parts: {pin['marks']}")
    if re.search(r'greater|less|round|more', pin['ask']):
        out.append(f"the line's question leans on the answer: {pin['ask']}")
    for t in pin['tries']:
        at = [lo + (hi - lo) * F(x, 100) for x in t['ats']]
        miss = [abs(v - x) / (hi - lo) for v, x in zip(vals, at)]
        if [js(m) for m in t['miss']] != miss:
            out.append(f"misses {t['miss']} should be {[str(m) for m in miss]}")
        if t['close'] != all(m <= F(1, 10) for m in miss):
            out.append(f'close is {t["close"]} for {miss}')
        if len(vals) == 2:
            wrong = abs(t['ats'][0] - t['ats'][1]) > 5 if vals[0] == vals[1] else (vals[0] < vals[1]) != (at[0] < at[1]) or at[0] == at[1]
            if t['order'] != wrong:
                out.append(f"order {t['order']} for {vals} at {at}")
        if t['whole'] and not (hi == 2 and vals[0] <= 1 and abs(vals[0] - F(t['ats'][0], 100)) <= F(1, 20) and miss[0] > F(1, 10)):
            out.append('whole-line idea does not fit')
        said = 0
        for s in t['lines']:
            if m := re.fullmatch(r'Your pin(?: for (\S+))? was at (\S+): (\S+) − (\S+) = (\S+) away\.', s):
                k = [i for i, x in enumerate(pin['targets']) if m[1] in (None, x['name'])][0]
                said += 1
                if num(m[2]) != at[k] or {num(m[3]), num(m[4])} != {at[k], vals[k]} or num(m[3]) - num(m[4]) != num(m[5]) or num(m[5]) <= 0:
                    out.append(f'wrong: {s}')
            elif m := re.fullmatch(r'Your pin(?: for (\S+))? was (close|right on its spot|too far left|too far right)\.', s):
                k = [i for i, x in enumerate(pin['targets']) if m[1] in (None, x['name'])][0]
                said += 1
                want = 'right on its spot' if miss[k] == 0 else 'close' if miss[k] <= F(1, 10) else 'too far right' if at[k] > vals[k] else 'too far left'
                if m[2] != want:
                    out.append(f'wrong: {s}')
            elif s == 'Both pins were right on their spots.':
                said += 2
                if any(miss): out.append(f'wrong: {s}')
            elif m := re.fullmatch(r'(\S+) lives between (\S+) and (\S+), (?:closer to (\S+)|exactly halfway, and halfway rounds up to (\S+))\.', s):
                x, y = num(m[2]), num(m[3])
                if num(m[1]) != vals[0] or not x <= vals[0] <= y or y - x != F(1, 10 ** int(a[1])): out.append(f'wrong: {s}')
                elif m[4] and num(m[4]) != (x if vals[0] - x < y - vals[0] else y): out.append(f'wrong: {s}')
                elif m[5] and not (vals[0] - x == y - vals[0] and num(m[5]) == y): out.append(f'wrong: {s}')
            elif m := re.fullmatch(r'Farther right is greater: (\S+) is to the right of (\S+)\.', s):
                if not num(m[1]) > num(m[2]) or {num(m[1]), num(m[2])} != set(vals): out.append(f'wrong: {s}')
            elif m := re.fullmatch(r'(\S+) and (\S+) live in the same spot, so they’re equal\.', s):
                if not num(m[1]) == num(m[2]) == vals[0]: out.append(f'wrong: {s}')
            elif m := re.fullmatch(r'Cut the line from 0 to 1 into (\d+) equal parts\. (\d+)/(\d+) is (\d+) parts? from 0\.', s):
                if m[1] != m[3] or m[2] != m[4] or F(int(m[2]), int(m[3])) != vals[0] or len(ms) != int(m[1]) + 1: out.append(f'wrong: {s}')
            elif m := re.fullmatch(r'(\S+) \+ (\S+) = (.+?)(?:, between (.+) and (.+))?\.', s):
                if num(m[1]) + num(m[2]) != num(m[3]) or num(m[3]) != vals[0]: out.append(f'wrong: {s}')
                if m[4] and not (num(m[4]) < vals[0] < num(m[5]) and num(m[5]) - num(m[4]) == F(1, 2)): out.append(f'wrong: {s}')
                if not m[4] and vals[0] % F(1, 2) != 0: out.append(f'wrong: {s}')
            elif s == 'This line goes to 2, so 1 is in the middle.':
                if not t['whole']: out.append(f'wrong: {s}')
            else:
                out.append(f'a sentence this checker does not know: {s}')
        if said != len(vals):
            out.append(f'{said} pins described, not {len(vals)}: {t["lines"]}')
    return out

def main(path):
    data = json.load(open(path))
    known = set(data['misconceptions'])
    problems = data['problems']
    fails = []
    variety = defaultdict(set)
    mis_seen = defaultdict(Counter)
    answer_pos = defaultdict(Counter)
    trap_seen, trap_checked = Counter(), Counter()
    pin_seen = Counter()

    def fail(p, msg):
        fails.append(f"{p['id']}: {msg}  [{p['ask']}]")

    for p in problems:
        key = (p['skill'], p['rung'])
        variety[key].add(p['ask'])
        spec = p['spec']
        try:
            got = solve(spec)
        except AssertionError as e:
            fail(p, f'spec does not hold: {e}')
            continue
        # 1. the answer
        if isinstance(got, F):
            if js(spec['expect']) != got:
                fail(p, f"expected {spec['expect']} but the solver gets {got}")
            if p['answer'].get('value') and js(p['answer']['value']) != got:
                fail(p, f"answer value {p['answer']['value']} is not {got}")
            if p['entry'] != 'choice' and num(p['answer']['display']) != got:
                fail(p, f"answer display {p['answer']['display']} is not {got}")
        else:
            if spec['expect'] != got:
                fail(p, f"expected {spec['expect']!r} but the solver gets {got!r}")
        # 2. the choices
        ch = p['choices']
        correct = [c for c in ch if c['correct']]
        if len(correct) != 1:
            fail(p, f'{len(correct)} correct choices')
        if len({c['label'] for c in ch}) != len(ch):
            fail(p, 'duplicate choice labels')
        if ch[p['answer']['index']]['correct'] is not True:
            fail(p, 'answer index does not point at the correct choice')
        answer_pos[key][p['answer']['index']] += 1
        for c in ch:
            if c['correct']:
                if isinstance(got, F) and c.get('value') and js(c['value']) != got:
                    fail(p, 'correct choice value is wrong')
                if spec['op'] == 'compare':
                    lbl = {'A': spec['args'][0], 'B': spec['args'][1], 'equal': 'They are equal'}[got]
                    if c['label'] != lbl:
                        fail(p, f"correct choice {c['label']!r} should be {lbl!r}")
                if spec['op'] == 'words' and c['label'] not in (spec['args'][0] if '.' in c['label'] or c['label'].isdigit() else got, got):
                    if c['label'] != got and num(c['label']) != num(spec['args'][0]):
                        fail(p, f"correct choice {c['label']!r} does not match {got!r}")
                if spec['op'] == 'expanded' and p['entry'] == 'choice' and c['label'] != got:
                    fail(p, f"correct expanded form {c['label']!r} should be {got!r}")
            else:
                m = c.get('misconception')
                if m:
                    mis_seen[key][m] += 1
                    if m not in known:
                        fail(p, f'unknown misconception {m}')
                if isinstance(got, F) and c.get('value') and js(c['value']) == got:
                    fail(p, f"wrong choice {c['label']} equals the answer")
        # 2b. wrong answers recognized when typed (M2m): wrong, all different, and each one really its idea
        traps = p.get('traps') or []
        if p['entry'] != 'choice' and not traps:
            fail(p, 'a typed problem with no known wrong answers')
        if len({t['value'] for t in traps}) != len(traps):
            fail(p, 'two known wrong answers with the same value')
        for t in traps:
            v = js(t['value'])
            trap_seen[t['misconception']] += 1
            if t['misconception'] not in known:
                fail(p, f"unknown misconception {t['misconception']}")
            if v == got or v <= 0:
                fail(p, f"known wrong answer {v} is the answer, or not above 0")
            ok = fits(p, t['misconception'], v)
            if ok is False:
                fail(p, f"{v} isn't what {t['misconception']} gives")
            if ok:
                trap_checked[t['misconception']] += 1
        # 2c. a win-back twin: the same kind of problem, new numbers, a new answer, and the same mistake possible
        if p.get('twinOf'):
            o = p['twinOf']
            if p['ask'] == o['ask'] or p['entry'] != o['entry'] or p['spec']['op'] != o['op']:
                fail(p, f"not a twin of {o['ask']}")
            if p['entry'] != 'choice' and p['answer']['display'] == o['answer']:
                fail(p, f"the twin has the same answer as {o['ask']}")
            if p.get('idea') and p['idea'] not in [t['misconception'] for t in traps] + [c.get('misconception') for c in ch]:
                fail(p, f"{p['idea']} can't show in the twin of {o['ask']}")
        # 2d. "Where does it live?": the line, the spots, and what it says about the pins
        if 'pin' in p:
            pin_seen[p['skill'], p['pin'] is not None] += 1
            for b in pin_faults(p):
                fail(p, b)
        # 3. rung limits
        for b in rung_rules(p):
            fail(p, b)
        # 4. EOU
        if spec['op'] in ('add', 'sub', 'mul', 'div') and (spec['op'], num(spec['args'][0]), num(spec['args'][1])) in EOU_SET:
            fail(p, 'Unit 3 EOU item')
        # 5. language
        texts = [p['ask'], p['say'], p['why'], *p['worked'], *[x for c in ch for x in (c['label'], c['say'], c['explain'])], *[t['explain'] for t in traps]]
        for t in texts:
            for b in BANNED:
                if re.search(b, t, re.I):
                    fail(p, f'banned phrase /{b}/ in: {t}')
            if re.search(ARTIFACTS, t):
                fail(p, f'number artifact in: {t}')
            if re.search(r'(^|[^\d])\.\d', t.replace('...', '')):
                fail(p, f'decimal without a leading zero in: {t}')
        # 6. read-aloud
        for t in [p['say'], p['answer']['say'], *[c['say'] for c in ch], *p['spoken']]:
            if re.search(r'\d', t):
                fail(p, f'digits in read-aloud text: {t}')

    # report
    print(f'Verde math verifier: {len(problems)} problems, {len(variety)} rungs')
    print(f'{"skill":8} {"rung":>4} {"distinct":>8}  misconceptions offered (count)')
    for key in sorted(variety):
        top = ', '.join(f'{m} {n}' for m, n in mis_seen[key].most_common(6))
        pos = answer_pos[key]
        print(f'{key[0]:8} {key[1]:>4} {len(variety[key]):>8}  {top}')
    print(f'\nKnown wrong answers: {sum(trap_seen.values())}. Worked out again here from their idea: {sum(trap_checked.values())}.')
    print('  no separate rule for: ' + ', '.join(f'{m} {n - trap_checked[m]}' for m, n in trap_seen.most_common() if n > trap_checked[m]))
    print('Number lines: ' + ', '.join(f"{s} {pin_seen[s, True]} of {pin_seen[s, True] + pin_seen[s, False]}" for s in ('cmp', 'round', 'fest')))
    if fails:
        print(f'\nFAILED: {len(fails)} problems')
        for f in fails[:40]:
            print('  ' + f)
        sys.exit(1)
    print('\nAll checks passed.')

if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'tools/verify/out/problems.json')

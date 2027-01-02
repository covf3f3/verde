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
    if op == 'share-by':  # so much shared, and each one's share: how many share it?
        return num(a[0]) / num(a[1])
    if op == 'share-of':  # so many sharers, and each one's share: how much was shared?
        return num(a[0]) * num(a[1])
    if op == 'udiv-size':  # so many wholes, cut into so many equal pieces: how big is one?
        return num(a[0]) / num(a[1])
    if op == 'udiv-start':  # so many equal shares, each this big: how much was shared?
        return num(a[0]) * num(a[1])
    if op == 'match':  # three stories; story_kind reads each card itself (match_faults)
        return ''.join(str(('fit', 'deal', 'each').index(k)) for k in a[2:])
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
    if op == 'scale':  # which side of the first number each product lands on, by multiplying it out here
        b = num(a[0])
        return ''.join('<' if num(x) * b < b else '>' if num(x) * b > b else '=' for x in a[1:])
    if op == 'scale-back':  # four numbers in front, then what happened three times: which one did it?
        b = num(a[0])
        def did(x):
            r = num(x) * b / b
            return 'the same' if r == 1 else ('a little ' if abs(r - 1) <= F(1, 8) else 'a lot ' if r <= F(1, 4) or r >= 2 else 'in between ') + ('less' if r < 1 else 'more')
        kinds = [did(x) for x in a[1:5]]
        assert len(set(kinds)) == 4, f'two numbers in front do the same thing: {kinds}'
        return ''.join(str(kinds.index(k)) for k in a[5:])
    if op == 'claim':
        return 'reasonable' if num(a[0]) + num(a[1]) == js(a[2]) else 'unreasonable'
    raise ValueError(f'unknown op {op}')

def story_kind(t, n, u):
    """Which of the three a story about n and a unit fraction u asks, from its words alone (KY.5.NF.7, step 3): 0 is n / u, 1 is
    u / n and 2 is n x u. If the story has n whole units (9 yards), that's the total, and u is the size of a piece. If it shares
    or cuts the fraction equally, the fraction is the total. If it asks for a total, it's n groups of u. Exactly one must hold."""
    units = r'(yard|cup|pound|hour|gallon)'
    whole = bool(re.search(rf'\b{n} {units}s\b', t))
    shares = bool(re.search(r'\bequal(ly)?\b', t)) and bool(re.search(rf'{re.escape(u)} {units}\b', t))
    total = bool(re.search(r'(in all|together)\?$', t))
    hits = [k for k, x in enumerate((whole, shares and not whole, total)) if x]
    assert len(hits) == 1, f'story_kind finds {len(hits)} kinds in: {t}'
    return hits[0]

# ---------------------------------------------------------------- independent statements of the rules

EOU = [('div', '7', '4'), ('div', '14', '5'), ('div', '10', '8'), ('mul', '2/3', '10/9'), ('mul', '1/4', '2/3'),
       ('mul', '3/5', '5/5'), ('mul', '3/5', '7/4'), ('mul', '3/5', '4/7'), ('mul', '3/5', '9/10'), ('mul', '2 3/5', '1/2'),
       ('mul', '3/4', '2/3'), ('mul', '0.5', '34'), ('mul', '1', '34'), ('div', '5', '1/4'), ('div', '2', '1/10'),
       ('div', '1/2', '3'), ('div', '1/3', '6'), ('div', '1/3', '18'), ('div', '1/18', '6'), ('mul', '2.5', '4.36'), ('div', '3.6', '0.6'),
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
        if r == 4 and '9' not in a[0].split('.')[1]: bad.append('rung 4 has a 9 in its decimals')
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
    if s == 'share':
        op = p['spec']['op']
        if (r == 5) != (op in ('share-by', 'share-of')): bad.append('working backward belongs to rung 5')
        if op == 'div':
            x, d = int(a[0]), int(a[1])
            left = x % d
            if (left, x < d) != {1: (0, False), 2: (1, False), 3: (max(2, left), False), 4: (left, True)}[r]: bad.append(f'rung {r}: {x} shared by {d} leaves {left}')
            if r > 1 and d not in (2, 3, 4, 5, 6, 8, 10, 12): bad.append('NF.3 sharers: 2, 3, 4, 5, 6, 8, 10 and 12')
            if left * d > 60 or x > 90: bad.append('too many pieces to draw')
        elif r == 5:
            x = num(a[1])
            sharers = num(a[0]) if op == 'share-of' else solve(p['spec'])
            if sharers not in (3, 4, 5, 6, 8, 10, 12) or x.denominator != sharers: bad.append('the share says how many share it')
            if ('div', x * sharers, sharers) in EOU_SET: bad.append('Unit 3 EOU item, worked backward')
    if s in ('fmul', 'farea'):
        def form(t):  # 'whole', 'under' (a fraction under 1), 'over' (5/4) or 'mixed', with its top and bottom
            if '/' not in t: return 'whole', int(t), 1
            top, bottom = map(int, t.split(' ')[-1].split('/'))
            return ('mixed' if ' ' in t else 'under' if top < bottom else 'over'), top, bottom
        (k1, t1, b1), (k2, t2, b2) = form(a[0]), form(a[1])
        x, y, ans = num(a[0]), num(a[1]), solve(p['spec'])
        for k, t, b in ((k1, t1, b1), (k2, t2, b2)):
            if k != 'whole' and (F(t, b).denominator != b or b not in (2, 3, 4, 5, 6, 8, 10, 12)): bad.append('fractions are in lowest terms, with a denominator the framework uses')
        if s == 'fmul':
            want = {1: ('whole', 'under'), 2: ('under', 'whole'), 3: ('under', 'whole'), 4: ('under', 'under'), 5: ('under', 'under')}[r]
            if (k1, k2) != want: bad.append(f'rung {r} is {want[0]} times {want[1]}')
            if r in (1, 2) and ans.denominator != 1: bad.append(f'rung {r} comes out whole')  # [Sean 12/23] for rung 1, too
            if r == 1 and x < 2 * b2: bad.append('rung 1 never lets the top number be the answer')
            if r in (2, 3, 5) and t1 < 2: bad.append('more than one part')
            if r == 3 and ans.denominator == 1: bad.append('rung 3 does not come out even')
            if r in (4, 5) and (t1 == 1) != (r == 4): bad.append('rung 4 takes one part of a fraction, and rung 5 more')
            if r in (1, 3) and t1 * t2 > 60: bad.append('too many pieces to draw')
            if r == 2 and not 2 <= y / b1 <= 9: bad.append('one part of the group is a basic fact')
        else:
            kinds = tuple(sorted((k1, k2)))
            if r == 1 and (k1, k2) != ('whole', 'under'): bad.append('rung 1 has one whole-number side')
            if r == 2 and not (kinds == ('under', 'under') and t1 == t2 == 1): bad.append('rung 2 is one tile: two unit fractions')
            if r == 3 and not (kinds == ('under', 'under') and t1 * t2 >= 3): bad.append('rung 3 has both sides under 1, and tiles to count')
            if r == 4 and kinds != ('over', 'under'): bad.append('rung 4 has one side longer than 1')
            if r == 5 and kinds != ('mixed', 'mixed'): bad.append('rung 5 has two mixed numbers')
            if r in (2, 3, 4) and b1 * b2 > 48: bad.append('too many tiles to draw')
    if s in ('fword', 'udiv'):
        def shape(t):
            if '/' not in t: return 'whole'
            top, bottom = map(int, t.split(' ')[-1].split('/'))
            if F(top, bottom).denominator != bottom or bottom not in (2, 3, 4, 5, 6, 8, 9, 10, 12, 15, 16, 18, 20, 24, 25, 27, 28, 30, 32, 36, 40): bad.append(f'{t} is not in lowest terms, or its bottom number is too odd')
            if top >= bottom: bad.append(f'{t} is not a proper fraction')
            return 'mixed' if ' ' in t else 'unit' if top == 1 else 'under'
        op = p['spec']['op']
        k = tuple({'unit': 'under'}.get(shape(t), shape(t)) for t in a[:2]) if s == 'fword' else tuple(shape(t) for t in a[:2])
        if s == 'fword':
            want = {1: {'mul': ('under', 'whole')}, 2: dict.fromkeys(('mul', 'add', 'sub'), ('under', 'under')), 3: dict.fromkeys(('mul', 'add', 'sub'), ('whole', 'mixed')),
                    4: {'mul': ('under', 'mixed'), 'add': ('mixed', 'under'), 'sub': ('mixed', 'under')}, 5: dict.fromkeys(('mul', 'add', 'sub'), ('mixed', 'mixed'))}[r]
            if want.get(op) != k: bad.append(f'rung {r} does not {op} {k}')
            if r == 1 and solve(p['spec']).denominator != 1: bad.append('rung 1 comes out whole')
            if r == 1 and a[0].startswith('1/'): bad.append('rung 1 takes more than one part')
            if op == 'sub' and num(a[0]) <= num(a[1]): bad.append('takes away more than there is')
        else:
            want = {1: [('div', ('whole', 'unit'))], 2: [('div', ('unit', 'whole'))], 3: [('match', ('whole', 'unit'))], 4: [('div', ('whole', 'unit')), ('div', ('unit', 'whole')), ('mul', ('whole', 'unit'))],
                    5: [('udiv-size', ('whole', 'whole')), ('udiv-start', ('whole', 'unit'))]}[r]
            if (op, k) not in want: bad.append(f'rung {r} does not {op} {k}')
            n, d = sorted((num(a[0]), num(a[1])))[1], None
            pair = (num(a[0]), solve(p['spec'])) if op == 'udiv-size' else (solve(p['spec']), num(a[0])) if op == 'udiv-start' else (num(a[0]), num(a[1]))
            if op != 'mul' and ('div', *pair) in EOU_SET or op == 'match' and ('div', pair[1], pair[0]) in EOU_SET: bad.append('Unit 3 EOU item')
            if op in ('div', 'mul') and not (4 <= n * (1 / min(num(a[0]), num(a[1]))) <= (100 if r == 4 else 30)): bad.append('too many pieces')
    if s == 'scale':
        def how(t): return 'mixed' if ' ' in t else 'fraction' if '/' in t else 'decimal' if '.' in t else 'whole'
        base, fronts = a[0], a[1:5] if r == 5 else a[1:]
        if (r == 5) != (p['spec']['op'] == 'scale-back'): bad.append('working backward belongs to rung 5')
        if r in (1, 2) and how(base) != 'whole': bad.append('rungs 1-2 scale a whole number')
        if r == 3 and not (how(base) == 'fraction' and num(base) < 1): bad.append('rung 3 scales a fraction')
        if num(base) in (F(3, 5), F(3, 4)): bad.append('the Unit 3 EOU scales 3/5 and makes a claim about 3/4')
        if any(('mul', num(x), num(base)) in EOU_SET for x in fronts): bad.append('Unit 3 EOU item')
        if len(set(fronts)) != len(fronts): bad.append('the same card twice')
        if r == 1 and any(not re.fullmatch(r'1/\d+|\d+', x) for x in fronts): bad.append('rung 1 is times a whole number or a unit fraction')
        if r in (2, 3) and any(how(x) != 'fraction' for x in fronts): bad.append('rungs 2-3 are times a fraction')
        if r == 4 and sum(how(x) in ('mixed', 'decimal') for x in fronts) < 2: bad.append('rung 4 is times mixed numbers and decimals')
        if r < 5 and len(set(solve(p['spec']))) < 2: bad.append('all three cards go in one lane')
        for x in fronts:
            top, _, bottom = x.split(' ')[-1].partition('/')
            if bottom and top != bottom and F(int(top), int(bottom)).denominator != int(bottom): bad.append(f'{x} is not in lowest terms')
    if s == 'read' and p['spec']['op'] == 'write':
        if places(p['answer']['display']) != {1: 1, 2: 2, 4: 3}.get(r): bad.append(f'rung {r} writes the wrong number of places')
    elif s == 'read' and places(a[0]) > 3: bad.append('NBT.3 stops at thousandths')
    # What the realm asks (M2l): the story keeps the problem's own numbers, and the price or the strength is near what it should be.
    if 'story' in p:
        for x in (a if s in ('addsub', 'fadd') else a[:1] if s in ('round', 'cmp', 'fest', 'pv') else []):
            if x not in p['story'].replace(',', ''): bad.append(f'the story leaves out {x}: {p["story"]}')
        if p.get('every'):  # M4b: a crew's first job and the taxes, with the bare problem under them: both numbers, and the power of ten
            flat = p['story'].replace(',', '')
            for x in a[:2] if s in ('mulw', 'divd') else a[:1] if s == 'p10' and p['spec']['op'] != 'pow10' else []:
                if x not in flat: bad.append(f'the story leaves out {x}: {p["story"]}')
            if s == 'p10' and not re.search(r'coins make 1 (gold|platinum)', p['story']):
                ten = p['ask'].split(' ')[0 if p['spec']['op'] == 'pow10' else 2]
                if ten not in p['story']: bad.append(f'the story leaves out {ten}: {p["story"]}')
            if p['spec']['op'] in ('add', 'sub', 'div') and s in ('addsub', 'fadd', 'divd') and not p['story'].endswith('?'): bad.append(f'the story does not end by asking: {p["story"]}')
            if len(p['story']) > 170: bad.append(f'the story is too long: {p["story"]}')
        if 'gold' in p:  # what the taxes or the festival come to: the answer, or the amount the student was given
            made = num(a[0]) if 'Ten gold coins' in p.get('story', '') else js(p['answer']['value']) if s in ('mulw', 'addsub') or p['spec']['op'] == 'div' else num(a[0])  # (gold into platinum: the gold is what the student was given)
            if js(p['gold']) != made: bad.append(f'the gold is {p["gold"]}, not {made}')
            if s == 'p10' and 'Ten gold' in p['story'] and js(p['answer']['value']) * 10 != made: bad.append(f'{made} gold is not that much platinum')
            if (made * 100).denominator != 1: bad.append(f'{made} gold is finer than a copper coin')
            tally = re.search(r'gold: (.*) coins\.', p['story'])
            if tally and sum(F(n) * {'platinum': 10, 'gold': 1, 'silver': F(1, 10), 'copper': F(1, 100)}[c] for n, c in re.findall(r'(\d+) (platinum|gold|silver|copper)', tally.group(1))) != made: bad.append(f'the coins are not {made}: {p["story"]}')
            if s == 'p10' and ('Ten silver' in p['story'] or 'Ten gold' in p['story']) != ('10' == str(num(p['ask'].split(' ')[2]))): bad.append(f'the wrong coins: {p["story"]} {p["ask"]}')
        w = p.get('event')
        if w:  # M2n: the story asks the question, with both of its numbers, and its first step names the right operation
            op, asks = p['spec']['op'], 'ask' in w
            if asks != (s in ('addsub', 'mulw', 'fadd', 'p10', 'divd', 'share', 'fmul', 'farea', 'fword', 'udiv') and p['entry'] not in ('choice', 'sort')): bad.append('a computing problem asks its question in words, and the others keep their own')
            if asks and not re.search(r'\?”?$', p['story']): bad.append(f'the story does not end by asking: {p["story"]}')
            if len(p['story']) > 170: bad.append(f'the story is too long: {p["story"]}')
            flat = p['story'].replace(',', '')
            for x in (a[:2] if s in ('mulw', 'divd', 'share', 'fmul', 'farea', 'fword') or (s == 'udiv' and op != 'match') else a[:1] if s == 'scale' or (s == 'p10' and op != 'pow10') else []):
                if x not in flat: bad.append(f'the story leaves out {x}: {p["story"]}')
            if s == 'p10':
                ten = p['ask'].split(' ')[0 if op == 'pow10' else 2]
                if ten not in p['story']: bad.append(f'the story leaves out {ten}: {p["story"]}')
            kinds, name = {'add': (('join',), '+ Add:'), 'sub': (('part', 'compare'), '− Subtract:'), 'mul': (('area',) if s == 'farea' else ('of', 'groups') if s == 'fword' else ('groups', 'area') if s != 'fmul' else ('groups',) if p['rung'] == 1 else ('of',), '× Multiply:'), 'div': (('split',), '÷ Divide:'), 'udiv-size': (('split',), '÷ Divide:'), 'udiv-start': (('groups',), '× Multiply:')}.get(op, ((), ''))
            if asks and kinds:
                sign, verb = name.split(' ')
                if w.get('kind') not in kinds: bad.append(f'{w.get("kind")} is not a story for {op}')
                if sign not in w['setup'] or verb not in w['setup']: bad.append(f'the first step names a different operation: {w["setup"]}')
                if any(sign2 in w['setup'] for sign2 in '+−×÷' if sign2 != sign): bad.append(f'the first step names two operations: {w["setup"]}')
                parts = re.search(r'equal groups of (\w+)', w['setup'])  # M3m: part of something is equal groups of fifths, the class's own words
                if (w['kind'] == 'of') != bool(parts and parts.group(1) in PARTS.values()): bad.append(f'the first step names the wrong groups: {w["setup"]}')
                if w['kind'] == 'of' and PARTS.get(num(a[0]).denominator) != parts.group(1): bad.append(f'{a[0]} is not {parts.group(1)}: {w["setup"]}')
            bad += flow_faults(p, w)
        near = p.get('near')
        if near and abs(js(near['got']) - js(near['want'])) > F(near['within']): bad.append(f'{near["got"]} is too far from {near["want"]}')
    return bad

PARTS = {2: 'halves', 3: 'thirds', 4: 'fourths', 5: 'fifths', 6: 'sixths', 7: 'sevenths', 8: 'eighths', 9: 'ninths', 10: 'tenths', 12: 'twelfths'}
COUNT = 'zero one two three four five six seven eight nine ten eleven twelve'.split()

def flow_faults(p, w):
    """The class flowchart on a hint (M3k), read again from the story: the answers it calls right have to lead to the operation
    that solves the problem, its numbers have to be in the story's order, and no line of it may give the answer away."""
    s, op, a, f, bad = p['skill'], p['spec']['op'], p['spec']['args'], w.get('flow'), []
    if s not in ('fword', 'udiv') or op == 'match': return ['a flowchart on a skill that has none'] if f else []
    if not f: return ['a story with no flowchart']
    said = {q['id']: q['options'][q['right']] for q in f['asks']}
    chart = {('No', 'No'): '+', ('No', 'Yes'): '×', ('Yes', 'No'): '−', ('Yes', 'Yes'): '÷'}.get((said.get('total'), said.get('equal')))
    need = {'add': '+', 'sub': '−', 'mul': '×', 'div': '÷', 'udiv-size': '÷', 'udiv-start': '×'}[op]
    if chart != need or f['op'] != need: bad.append(f'the chart lands on {chart} and says {f["op"]}, not {need}')
    if [f['a'], f['b']] != a[:2]: bad.append(f'the chart uses {f["a"]} and {f["b"]}, not {a[:2]}')
    if [q['id'] for q in f['asks']][-2:] != ['total', 'equal']: bad.append('the chart asks about the total, then equal parts')
    story = p['story'].replace(',', '')
    # "2/5 of the rope" is a part; "2/5 of a yard" is an amount. The story's own words have to agree with the first question.
    part = lambda x: bool(re.search(rf'(?<![\d/ ]){re.escape(x)} of (it|them|the|his|her|their|that|those|these)\b|(?<=[a-z:]) {re.escape(x)} of (it|them|the|his|her|their|that|those|these)\b', story))
    if s == 'fword' and op == 'mul' and num(a[0]) < 1:
        if not part(a[0]): bad.append(f'{a[0]} is not a part of anything in: {story}')
        if 'of' not in said or not re.match(r'(the|our) ', said['of']): bad.append('the chart does not ask what the fraction is a part of')
        x, last = num(a[0]), f['asks'][-1]  # 2/5 of the rope: "equal groups of fifths. Five fifths make all of the rope, and you need two."
        many = PARTS[x.denominator]
        want = f"equal groups of {many}. {COUNT[x.denominator].capitalize()} {many} make all of {said.get('of')}, and you need {COUNT[x.numerator]}."
        if not (last['yes'].endswith(want) and last['no'].endswith(want)): bad.append(f'the equal groups are {want} The chart says: {last["yes"]}')
    elif s == 'fword' and any(num(x) < 1 and part(x) for x in a[:2]): bad.append(f'an amount that reads as a part: {story}')
    if 'of' in said and op == 'sub' and not said['of'].startswith('1 '): bad.append('an amount is a part of 1 unit')
    if 'of' in said and op not in ('mul', 'sub'): bad.append('asks what a fraction is a part of when nothing is')
    ans = p['answer']['display']
    if ans not in a[:2]:
        for t in [x for q in f['asks'] for x in (q['q'], q['yes'], q['no'], *(q['options'] if q['id'] != 'of' else []))] + [f['done']]:
            if re.search(rf'(?<![\d/]){re.escape(ans)}(?![\d/]| \d)', re.sub(r'\b1 (whole )?(group|share)', 'one', t).replace('1 ' + said.get('of', '1 ')[2:], '')): bad.append(f'the chart gives away {ans}: {t}')
    return bad


def match_faults(p):
    """Three stories to match: each card's lane from its own words, the lanes' labels, the questions a wrong lane asks, and which lanes each idea would choose."""
    s, (n, u), bad = p['sort'], p['spec']['args'][:2], []
    if [l['label'] for l in s['lanes']] != [f'{n} ÷ {u}', f'{u} ÷ {n}', f'{n} × {u}']: bad.append('the lanes are the three expressions')
    kinds = []
    for c in s['cards']:
        t = c['label']
        if t.count(u) != 1 or not re.search(rf'(?<![\d/]){n}(?![\d/])', t): bad.append(f'a story without both numbers: {t}')
        if not t.endswith('?') or len(t) > 100: bad.append(f'a story that is too long, or does not ask: {t}')
        kinds.append(story_kind(t, n, u))
        if c['lane'] != kinds[-1]: bad.append(f'{t} is in lane {c["lane"]}, not {kinds[-1]}')
        for k, x in enumerate(c['wrong']):
            if (x == '') != (k == kinds[-1]): bad.append('every wrong lane says something, and the right one nothing')
            if x and not x.endswith('?'): bad.append(f'a hint should ask something: {x}')
    if len({c['label'] for c in s['cards']}) != 3 or len(set(kinds)) < 2: bad.append('three different stories, not all of one kind')
    for x in s['ideas']:
        for c, k in zip(s['cards'], kinds):
            rule = {'div-kinds': {0, 1} if k < 2 else {2}, 'story-operation': {k, 2} if k < 2 else {0, 1, 2}}.get(x['id'])
            if rule is None: bad.append(f"no rule for {x['id']}")
            elif set(x['lanes'][s['cards'].index(c)]) != rule: bad.append(f"{x['id']} would put a story in {sorted(rule)}")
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
        if '/' not in s: return int(s), 0, 1
        w, _, f = s.rpartition(' ')
        t, _, b = f.partition('/')
        return int(w or 0), int(t), int(b)
    if p['skill'] == 'udiv':
        x, y = num(a[0]), num(a[1])  # n and 1/d, or n and k going backward
        right = solve(p['spec'])
        if m == 'story-operation': return v != right and v in (x + y, abs(x - y), x * y, x / y, y / x)
        if m == 'div-kinds': return v == (y / x if op == 'div' else y / x) and v != right  # the other way round, or one piece shared when there are groups of it
        if op == 'div' and x > y:  # how many pieces fit
            return {'div-smaller': v == x * y, 'one-whole': v == 1 / y, 'bottoms-added': v == x + 1 / y}.get(m)
        if op == 'div':  # one piece shared
            return {'wrong-whole': v == 1 / y, 'bottoms-added': v == 1 / (1 / x + y)}.get(m)
        if op == 'mul': return {'fraction-divide': v == x / y, 'scale-both': v == y, 'pieces-count': v == x}.get(m)
        if op == 'udiv-size': return {'div-reversed': v == y / x, 'wrong-whole': v == 1 / y}.get(m)
        if op == 'udiv-start': return {'scale-both': v == y, 'wrong-whole': v == 1 / x, 'pieces-count': v == 1 / right}.get(m)
        return None
    if m == 'part-or-amount':  # a part of something taken for an amount, or an amount taken for a part
        x, y = num(a[0]), num(a[1])
        return v == (abs(x - y) if op == 'mul' else x * y)
    if p['skill'] == 'fword' and op == 'mul' and m != 'story-operation':
        x, y = num(a[0]), num(a[1])
        w1, w2 = int(x), int(y)
        f1, f2 = x - w1, y - w2
        four = [w1 * w2, w1 * f2, f1 * w2, f1 * f2]
        if m == 'fraction-left-alone': return v == x * w2 + f2  # so many groups of the wholes, and the fraction once
        if m == 'parts-separately': return v == four[0] + four[3]
        if m == 'partial-missing': return v in [sum(four) - q for q in four if q] + [four[0], x * w2, x * f2, w1 * y, w2 + x * f2]
        if m == 'one-part': return v == y / x.denominator
        if m == 'pieces-count': return v == (x.numerator * y if w2 == y else x.numerator * F(y.numerator, x.denominator) if y.numerator % x.denominator == 0 else x.numerator * y.numerator)
        if m == 'fraction-divide': return v in (x / y, y / x)
        if m == 'one-fraction': return v in (x, y)
        if m == 'times-add-across': return v == F(x.numerator + y.numerator, x.denominator + y.denominator)
        return None
    if m == 'story-operation':  # what any other operation gives with the story's two numbers
        def value(t): return (lambda w, n, d: w + F(n, d))(*frac(t)) if '/' in t else num(t)
        x, y = value(a[0]), value(a[1])
        gives = {'add': [x + y], 'sub': [abs(x - y)], 'mul': [x * y], 'div': [x / y, y / x]}
        right = {'add': x + y, 'sub': x - y, 'mul': x * y, 'div': x / y}[op]
        return v != right and any(v in vals for k, vals in gives.items() if k != op)
    if m in ('share-order', 'share-partway', 'share-pieces'):
        if op == 'div':
            x, d = int(a[0]), int(a[1])
            q, left = divmod(x, d)
            if m == 'share-order': return v == F(d, x)
            if m == 'share-partway': return left > 0 and v in ({F(q), q + F(1, d)} - {F(0), F(x, d)})
            return left > 0 and v != F(x, d) and any(v == q + F(left, k) for k in range(2, x + 13) if k != d)
        share = num(a[1])
        things, d = (num(a[0]), num(a[0]) / share) if op == 'share-by' else (num(a[0]) * share, num(a[0]))
        if m == 'share-order': return v == (things if op == 'share-by' else d)
        if m == 'share-partway': return v == things * d or (op == 'share-of' and v == int(share) * d)
        return False
    if p['skill'] in ('fmul', 'farea'):  # one number times another, with at least one fraction (KY.5.NF.4)
        x, y = num(a[0]), num(a[1])
        (w1, n1, d1), (w2, n2, d2) = [frac(t) if '/' in t else (0, int(t), 1) for t in a[:2]]
        one = F(n1, d1), F(n2, d2)
        if m == 'times-as-add': return v == x + y
        if m == 'fraction-divide': return v in (x / y, y / x)
        if w1 or w2:  # mixed numbers: four partial products
            q = [w1 * w2, w1 * one[1], one[0] * w2, one[0] * one[1]]
            if m == 'parts-separately': return v == q[0] + q[3]
            if m == 'partial-missing': return v in [sum(q) - z for z in q[1:]] + [q[0], q[0] + q[1], q[0] + q[2]]
            return False
        if m == 'pieces-count': return v == n1 * n2 or (n1 == n2 == 1 and v == d1 * d2)  # the pieces, counted as wholes
        if m == 'one-part': return v == F(1, d1) * (y if d1 > 1 and p['skill'] == 'fmul' else F(1, d2)) or (d1 == 1 and v == F(n1, d2))
        if m == 'one-fraction': return v in one and d1 > 1 and d2 > 1
        if m == 'scale-both': return 1 in (d1, d2) and v == (one[1] if d1 == 1 else one[0])  # n times the top and the bottom changes nothing
        if m == 'times-add-across': return v == F(n1 + n2, d1 + d2) or (n1 == n2 == 1 and v == F(1, d1 + d2))
        return None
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
        if m == 'own-digit': return v == lo + u and int(lo * 10 ** q) % 10 == 9 and x < lo + u / 2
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


# ---- story plans (M4d): which kind of story is it? Read again from its words, not from the game's label.
KIND_OP = {'join': 'add', 'take': 'sub', 'comp': 'sub', 'group': 'mul', 'part': 'mul', 'area': 'mul', 'fit': 'div', 'share': 'div'}
KIND_FROM = {'join': 1, 'take': 1, 'group': 1, 'share': 1, 'comp': 2, 'fit': 2, 'area': 2, 'part': 4}  # the step each one first comes up on
PLAN_SIGN = {'add': '+', 'sub': '−', 'mul': '×', 'div': '÷'}
ONE_GROUP = r"\b(each|every|per|one|apiece|covers|charges|costs|lasts|takes|holds|weighs|cuts|digs?|burns?|needs?|wants|walk|earns|pays?|grows|uses|eats?|naps?|makes|gives|share|fills?|long|plant|draws|laid|fit|to a|at a time|for)\b"

def marked(text):
    """The story with its numbers in, and each number's place: ('...', {0: (at, value), 1: (at, value)})."""
    out, at, last = '', {}, 0
    for m in re.finditer(r'<([01]):([^>]+)>', text):
        out += text[last:m.start()]
        at[int(m[1])] = (len(out), m[2])
        out += m[2]
        last = m.end()
    return out + text[last:], at

def clause(text, at):
    """The part of the sentence a number is in, between commas and full stops (a decimal point isn't one)."""
    cuts = [0] + [m.end() for m in re.finditer(r'[,;:?!“”]\s*|\.(?!\d)\s*|\band\b', text)] + [len(text)]
    lo = max(c for c in cuts if c <= at)
    return text[lo:min(c for c in cuts if c > at)]

def kind_faults(kind, text, op=None):
    """Whether a story really is this kind, by what its question asks and what each number counts."""
    out = []
    plain, at = marked(text)
    if sorted(at) != [0, 1]:
        return [f'plan: the story needs both numbers once: {text}']
    if not re.search(r'\?[”"]?$', plain):
        out.append(f'plan: the story stops before its question: {plain}')
    a, b = num(at[0][1]), num(at[1][1])
    ask = re.split(r'(?<=[.!?”])\s+', plain)[-1].lower()
    whole = plain.lower()
    if op and KIND_OP[kind] != op:
        out.append(f'plan: {kind} is not {op}')
    if kind == 'take' and not (a > b and (re.search(r'\bleft\b|\bstill\b|to spare|change|really', ask) or re.search(r'takes [\d. /]+ gold off|he keeps', whole))):
        out.append(f'plan: nothing goes, or the bigger number is not first: {plain}')
    if kind == 'comp' and not (a > b and re.search(r'more|longer|higher|heavier|lighter|taller|farther|extra|shrink|too short|above|wider|less', ask)):
        out.append(f'plan: it does not compare, or the bigger number is not first: {plain}')
    if kind == 'share' and not (b.denominator == 1 and b > 1 and re.search(r'equal|evenly|the same amount|gets? the same|fair', whole)):
        out.append(f'plan: no equal share, or not a whole number of shares: {plain}')
    if kind == 'part' and not (a < 1 and re.search(re.escape(at[0][1].lower()) + r' of (it|them|that|the way|the |\d)', whole)):
        out.append(f'plan: the first number is not a part of something: {plain}')
    if kind == 'area' and not re.search(r'square|\bwide\b| by ', whole):
        out.append(f'plan: no rectangle here: {plain}')
    if kind == 'group' and a != b:
        first, second = clause(plain, at[0][0]).lower(), clause(plain, at[1][0]).lower()
        if re.search(r'\b(each|every)\b', first) and not re.search(r'\b(each|every)\b', second) and not re.search(r'\b(crates?|baskets|chests|carts|boxes|trays|jars|saucers|wagons|crews?|towns|families|visitors|cats|sheds|scouts)\b', first):
            out.append(f'plan: the groups and what is in 1 look turned round: {plain}')
        if b.denominator == 1 and a.denominator != 1:
            out.append(f'plan: a part of a group is counted as how many groups: {plain}') if not re.search(r'hour|mile|acre|sack|row|day|light', whole) else None
    if kind == 'fit' and not (re.search(ONE_GROUP, clause(plain, at[1][0]).lower()) and re.search(r'how many|how much', ask)):
        out.append(f'plan: the second number is not the size of 1 group: {plain}')
    if kind in ('join', 'group', 'area') and re.search(r'\bleft\b(?! path)', ask):
        out.append(f'plan: the question asks what is left: {plain}')
    return out

BREWS_SEEN = Counter()
def brew_faults(p):
    """A potion's story, cut into its parts (M4e): two amounts, one phrase that tells what happens, and one sentence that changes nothing."""
    parts, out, (a, b) = p['brew'], [], [x if not re.fullmatch(r'\d{4,}', x) else f'{int(x):,}' for x in p['spec']['args'][:2]]
    BREWS_SEEN[p['skill']] += 1
    if sorted(x['role'] for x in parts if x['role']) != ['a', 'b', 'h', 'x']:
        return [f"brew: it needs two amounts, what happens and one extra: {[x['role'] for x in parts]}"]
    if re.sub(r' {2,}', ' ', ''.join(x['text'] for x in parts)).strip() != p['event']['ask']:
        out.append('brew: the parts are not the story')
    by = {x['role']: x for x in parts if x['role']}
    if by['a']['nums'] != [a] or by['b']['nums'] != [b]:
        out.append(f"brew: the amounts are {by['a']['nums']} and {by['b']['nums']}, not {a} and {b}")
    if re.search(r'\d', by['h']['text']) or len(by['h']['text'].split()) < 3:
        out.append(f"brew: what happens is a whole phrase with no number in it, never a key word: {by['h']['text']}")
    if re.search(r'\d', ''.join(x['text'] for x in parts if x['role'] is None)):
        out.append('brew: a number outside the parts')
    extra = by['x']['text']
    if not re.fullmatch(r'[A-Z][^.?!]*\.', extra) or set(re.findall(r'\d+', extra)) & {a, b}:
        out.append(f'brew: the extra is not one sentence with a number of its own: {extra}')
    if re.search(r'\b(cups?|ounces?|scoops?|vials?|jars?|pots?|sparks?|quarts?|piles?|moonwater|starlight|dew|honey|juice|petals|powder|sand|rainwater)\b', extra):
        out.append(f"brew: the extra could be part of the potion: {extra}")
    return out

SIGNS_SEEN = Counter()
def plan_faults(p, got):
    x, s, out = p['plan'], p['spec'], []
    op = {'add': 'add', 'sub': 'sub', 'mul': 'mul', 'div': 'div'}.get(s['op'])
    if op is None:
        return [f"plan: {s['op']} has no plan"]
    out += kind_faults(x['kind'], x['text'], op)
    story = (p.get('event') or {}).get('ask') or p.get('story') or ''
    plain, at = marked(x['text'])
    if not (story.startswith(plain) or plain.startswith(story)):
        out.append(f'plan: the story changed: {plain}')
    a, b = (num(v) for v in x['vals'])
    if {at[0][1], at[1][1]} != set(x['vals']) or at[0][1] != x['vals'][0]:
        out.append(f'plan: the spots hold other numbers: {x}')
    worth = {'add': a + b, 'sub': a - b, 'mul': a * b, 'div': a / b}[op]
    if p['skill'] not in ('fword', 'p10') and p['entry'] != 'choice' and p['spec']['op'] in PLAN_SIGN and worth != got and p['skill'] not in ('fest',):
        out.append(f"plan: {x['vals']} give {worth}, not {got}")
    l, sign, r = re.fullmatch(r'(.+) ([+−×÷]) (.+)', x['equation']).groups()
    if sign != PLAN_SIGN[op] or {l, r} != set(x['vals']):
        out.append(f"plan: the equation is {x['equation']}")
    if x['any'] != (x['kind'] in ('join', 'area') or x['vals'][0] == x['vals'][1]):
        out.append(f"plan: {x['kind']} takes its numbers {'either way' if x['any'] else 'one way'}")
    small = any(num(v) < 1 for v in x['vals'])
    base = KIND_FROM[x['kind']]
    for rung, q in enumerate(x['asks'], 1):
        if (q is None) != (base > rung):
            out.append(f"plan: asked on step {rung}, and it belongs to step {base}")
        if q is None: continue
        want = rung if rung in (1, 2, 5) else 4 if x['kind'] == 'part' else 3 if small else 2
        if q['step'] != want or q['moves'] != (want == rung):
            out.append(f"plan: on step {rung} it counts on step {q['step']}, not {want}")
        if rung == 5:
            if q['picks'] or q['hide'] or not q['sign']: out.append('plan: the last step chooses + − × ÷, with the numbers showing')
            continue
        if q['hide'] != (rung <= 2):
            out.append(f'plan: numbers {"hidden" if q["hide"] else "showing"} on step {rung}')
        if q['sign']:  # the equation with a gap: its sign is the choice, so there are no boards
            SIGNS_SEEN[x['kind']] += 1
            if q['picks']: out.append('plan: a missing sign comes with boards, too')
            continue
        kinds = [k['kind'] for k in q['picks']]
        if len(kinds) != 3 or x['kind'] not in kinds or len({KIND_OP[k] for k in kinds}) != 3:
            out.append(f'plan: the choices need three operations, and one has to be right: {kinds}')
        if any(KIND_FROM[k] > rung for k in kinds):
            out.append(f'plan: a choice from a later step on step {rung}: {kinds}')
        if {k['form'] for k in q['picks']} != {'pic', 'words'}:
            out.append('plan: the choices need a picture and a sentence')
    return out

PIECES = {2: 'halves', 3: 'thirds', 4: 'fourths', 5: 'fifths', 6: 'sixths', 8: 'eighths', 10: 'tenths', 12: 'twelfths'}


def sum_one_faults(p):
    """Is 3/8 + 7/10 more than 1? The steps have to settle it (M5j) [Sean 1/2/2027]: parts on both sides of 1/2 don't, so those make a whole, with a comparison a student can see."""
    bad, (sa, sb), w, half = [], p['spec']['args'], p['worked'], F(1, 2)
    x, y = num(sa), num(sb)
    s = x + y
    side = lambda v: 'more than' if v > half else 'less than' if v < half else 'the same as'
    verdict = 'more than' if s > 1 else 'less than' if s < 1 else None
    if half in (x, y): bad.append('a part that is exactly 1/2 has no step of its own')
    if f'{sa} is {side(x)} 1/2, and {sb} is {side(y)} 1/2.' not in w[0]: bad.append(f'first step: {w[0]}')
    if (x > half) == (y > half):
        want = f"Both parts are {side(x)} 1/2, so together they are {side(x)} 1."
        if len(w) != 2 or w[1] != want or 'whole' in p['model']['data']: bad.append(f'same side of 1/2, and the last step is: {w[-1]}')
        if verdict != side(x): bad.append('two parts on one side of 1/2 must settle it')
        return bad
    (sh, hi), (sl, lo) = ((sa, x), (sb, y)) if x > y else ((sb, y), (sa, x))
    m = re.fullmatch(r'Make a whole instead\. (\S+) needs (\S+) more to make 1\. Is (\S+) more than that, less, or the same\?', w[1]) if len(w) == 3 else None
    if not m: return bad + [f'one part on each side of 1/2, and nothing settles it: {w}']
    need = num(m[2])
    if m[1] != sh or m[3] != sl or hi + need != 1: bad.append(f'making a whole: {w[1]}')
    if p['model']['data'].get('whole') != [sh, m[2], sl]: bad.append('the picture shows other numbers')
    if not (lo.denominator == need.denominator or lo.numerator == need.numerator): bad.append(f'{sl} and {m[2]} take work to compare')
    for t in w[:2]:
        if re.search(r'than 1\b(?!/)|they make 1\b', t): bad.append(f'the answer is in a step before the last: {t}')
    if lo == need: want = f'{sl} is exactly what {sh} needs, so together they make 1.'
    else:
        bigger = 'more' if lo > need else 'less'
        why = f'{sl} and {m[2]} are both {PIECES[lo.denominator]}, and {lo.numerator} is {bigger} than {need.numerator}' if lo.denominator == need.denominator else \
            f"{sl} and {m[2]} are both {lo.numerator} piece{'' if lo.numerator == 1 else 's'}. {PIECES[lo.denominator].capitalize()} are {'bigger' if lo > need else 'smaller'} than {PIECES[need.denominator]}"
        want = f'{why}, so {sl} is {bigger} than {sh} needs. Together they are {verdict} 1.'
    if w[2] != want: bad.append(f'the last step: {w[2]!r}, not {want!r}')
    return bad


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
        slid = (lo % size) / size * 10
        if hi - lo != size or slid not in ((0, 3, 5, 7) if p['rung'] == 4 else (0, 5)):
            out.append(f'rounding to {a[1]} places sits on {lo} to {hi}')
        if js(p['answer']['value']) in (lo, hi):
            out.append(f"the line's own end is the answer: {lo} to {hi}")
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
            elif m := re.fullmatch(r'Your pin(?: for (\S+))? was (close|almost exactly on it|right on its spot|too far left|too far right)\.', s):
                k = [i for i, x in enumerate(pin['targets']) if m[1] in (None, x['name'])][0]
                said += 1
                want = 'right on its spot' if miss[k] == 0 else 'almost exactly on it' if miss[k] <= F(1, 50) else 'close' if miss[k] <= F(1, 10) else 'too far right' if at[k] > vals[k] else 'too far left'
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

def pinned_faults(tries, v, lo, hi, exact, sentences, out):
    """What a guess hears back, worked out again: the distance or how close it was. Everything else has to be in `sentences`, which checks itself."""
    for t in tries:
        at = lo + (hi - lo) * F(t['ats'][0], 100)
        miss = abs(v - at) / (hi - lo)
        if js(t['miss'][0]) != miss or t['close'] != (miss <= F(1, 10)) or t['bull'] != (miss <= F(1, 50)):
            out.append(f"a guess at {at} for {v} is counted wrong: {t['miss']} {t['close']} {t['bull']}")
        said = 0
        for s in t['lines']:
            if m := re.fullmatch(r'Your (?:guess|pin) was at (\S+): (\S+) − (\S+) = (\S+) away\.', s):
                said += 1
                if num(m[1]) != at or {num(m[2]), num(m[3])} != {at, v} or num(m[2]) - num(m[3]) != num(m[4]) or num(m[4]) <= 0: out.append(f'wrong: {s}')
            elif m := re.fullmatch(r'Your (?:guess|pin) was (right on its spot|almost exactly on it|close|too far left|too far right)\.', s):
                said += 1
                want = 'right on its spot' if miss == 0 else 'almost exactly on it' if miss <= F(1, 50) else 'close' if miss <= F(1, 10) else 'too far right' if at > v else 'too far left'
                if m[1] != want: out.append(f'wrong: {s}')
            else:
                sentences(s)
        if said != 1: out.append(f"{said} guesses described: {t['lines']}")

SIGNS = {'add': '+', 'sub': '−', 'mul': '×', 'div': '÷'}
def work(a, sign, b):
    return a + b if sign == '+' else a - b if sign == '−' else a * b if sign == '×' else a / b

def land_faults(p, v):
    """"About where will it land?" (M4c): the line, what stands on it, and why the answer makes sense, all from the problem alone. `v`: the answer, already solved again."""
    out, l, args = [], p['land'], [num(a) if re.fullmatch(r'[\d.,/ ]+', a) else None for a in p['spec']['args']]
    sign = SIGNS.get(p['spec']['op'])
    if not isinstance(v, F): v = num(p['spec']['args'][0])  # a number to read: the answer is how it's written
    hi = js(l['hi'])
    if js(l['v']) != v or num(l['exact']) != v: out.append(f"the spot {l['v']} is not the answer {v}")
    if l['ends'][0] != '0' or num(l['ends'][1]) != hi or v > hi * F(9, 10) or v <= 0: out.append(f'{v} does not fit on 0 to {hi}')
    if hi not in (1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000): out.append(f'the line ends at {hi}')
    if re.search(r'greater|less|more|\d', l['ask']): out.append(f"the question leans on the answer: {l['ask']}")
    for m in l['marks']:
        x = js(m['v'])
        if num(m['label']) != x or not 0 < x < hi: out.append(f"a landmark at {x} says {m['label']}")
        if m['pic'] == 'pack' and (num(m['each']) * m['n'] != x or not m['note'].startswith(f"{m['n']} ")): out.append(f"{m['note']} do not add up to {x}")
        if m['pic'] == 'pad' and 'square yard' not in m['note']: out.append(f"a slab without square yards: {m['note']}")
        if m['pic'] in ('pad', 'plank') and x / hi not in (F(1, 5), F(4, 5), F(1, 4), F(3, 4), F(1, 2)): out.append(f'a landmark at {x} on 0 to {hi} depends on the answer')
    def sentence(s):
        if m := re.fullmatch(r'A quick guess: (.+?) (.) (.+?) is about (.+?) (.) (.+?) = (.+?)\.', s):
            a, b, x, y, e = num(m[1]), num(m[3]), num(m[4]), num(m[6]), num(m[7])
            if m[2] != sign or m[5] != sign or [a, b] != args[:2] or work(a, sign, b) != v: out.append(f'not this problem: {s}')
            if work(x, sign, y) != e or (x, y) == (a, b) or abs(e - v) > hi / 10: out.append(f'wrong: {s}')
            if (p['spec']['op'], x, y) in EOU_SET: out.append(f'Unit 3 EOU item in: {s}')
        elif m := re.fullmatch(r'It makes sense: (.+?) × (.+?) is between (.+?) × (.+?) = (.+?) and (.+?) × (.+?) = (.+?)\.', s):
            a, b, c, d, e, f, g, h = (num(m[k]) for k in range(1, 9))
            if [a, b] != args[:2] or a * b != v or c * d != e or f * g != h or not (e < v < h and c <= a <= f and d <= b <= g and all(q.denominator == 1 for q in (c, d, f, g))): out.append(f'wrong: {s}')
        elif m := re.fullmatch(r'It makes sense: (.+?) (.) (.+?) is (less|more) than (.+?), because (.+?) is (less|more) than (.+?)\.', s):
            a, b, x, c, d = num(m[1]), num(m[3]), num(m[5]), num(m[6]), num(m[8])
            if m[2] != sign or [a, b] != args[:2] or work(a, sign, b) != v: out.append(f'not this problem: {s}')
            if (v < x) != (m[4] == 'less') or v == x or (c < d) != (m[7] == 'less') or c == d or c not in (a, b): out.append(f'wrong: {s}')
        elif m := re.fullmatch(r'It makes sense: (\S+) is (less|more) than (\S+), so each share is (less|more) than 1\.', s):
            if [num(m[1]), num(m[3])] != args[:2] or (num(m[1]) < num(m[3])) != (m[2] == 'less') or (v < 1) != (m[4] == 'less') or v == 1: out.append(f'wrong: {s}')
        elif m := re.fullmatch(r'(\S+) lives between (\S+) and (\S+)\.', s):
            if num(m[1]) != v or not num(m[2]) < v < num(m[3]) or num(m[3]) - num(m[2]) != 1: out.append(f'wrong: {s}')
        else: out.append(f'a sentence this checker does not know: {s}')
    pinned_faults(l['tries'], v, F(0), hi, l['exact'], sentence, out)
    for s in l['says']:
        x, at = num(s['answer']), hi * F(s['at'], 100)
        want = None if abs(v - at) > hi / 10 else f"Look at your guess: {s['answer']} is off the end of the line!" if x > hi else f"Look at your guess: {s['answer']} is far to the {'right' if x > at else 'left'} of it." if abs(x - at) > hi / 5 else None
        if s['said'] != want: out.append(f"after {s['answer']}: {s['said']!r}, not {want!r}")
    return out

def part_faults(l):
    """How far along something is, from its work alone."""
    out, done, need = [], js(l['done']), F(l['need'])
    v = done / need
    if js(l['v']) != v or num(l['exact']) != v: out.append(f"{done} of {need} is not {l['exact']}")
    ms = [js(m['v']) for m in l['marks']]
    if [num(m['label']) for m in l['marks']] != ms or ms[0] != 0 or ms[-1] != 1 or len({b - a for a, b in zip(ms, ms[1:])}) != 1: out.append(f"marks are not equal parts: {l['marks']}")
    def sentence(s):
        if m := re.fullmatch(r'Cut the line from 0 to 1 into (\d+) equal parts\. (\d+)/(\d+) is (\d+) parts? from 0\.', s):
            if int(m[1]) != need or m[1] != m[3] or m[2] != m[4] or int(m[2]) != done or len(ms) != need + 1: out.append(f'wrong: {s}')
        elif m := re.fullmatch(r'Half of (\S+) is (\S+), so (.+?) is (more than|less than) 1/2\.', s):
            if num(m[1]) != need or num(m[2]) * 2 != need or num(m[3]) != v or (v > F(1, 2)) != (m[4] == 'more than') or v == F(1, 2): out.append(f'wrong: {s}')
        elif m := re.fullmatch(r'Half of (\S+) is (\S+), so (.+?) is 1/2 of the way\.', s):
            if num(m[1]) != need or num(m[2]) * 2 != need or num(m[3]) != v or v != F(1, 2): out.append(f'wrong: {s}')
        else: out.append(f'a sentence this checker does not know: {s}')
    pinned_faults(l['tries'], v, F(0), F(1), l['exact'], sentence, out)
    return out

def eqs(line):
    """Every "… = …" in a step of an advisor's work: is it true? Worked out here, one × or ÷ or + or − at a time."""
    out = []
    line = re.sub(r'10[\u00b9\u00b2\u00b3\u2070-\u2079]+ is ', '', line)
    for part in re.split(r'[:;]|, and |, which is | and (?=\d+ ×)|\. |\.$', re.sub(r'(\d) (tenths?|hundredths?|thousandths?|tens?|ones?)\b', lambda m: m[1] + ' \u00a7' + m[2], line)):
        if '=' not in part: continue
        def unit(w): return next(v for k, v in (('hund', F(1, 100)), ('thou', F(1, 1000)), ('tenth', F(1, 10)), ('ten', F(10)), ('one', F(1))) if w[1:].startswith(k))
        def side(t):
            t = t.replace(',', '')
            toks = re.findall(r'\d+ \d+/\d+|\d+/\d+|\d+(?:\.\d+)?|[+\u2212\u00d7\u00f7]|\u00a7[a-z]+', t)
            vals, ops = [], []
            for x in toks:
                if x in '+\u2212\u00d7\u00f7': ops.append(x)
                elif x[0] == '\u00a7': vals[-1] *= unit(x)
                else: vals.append(sum((F(y) for y in x.split(' ')), F(0)))
            if not vals or len(ops) != len(vals) - 1: return None
            i = 0
            while i < len(ops):
                if ops[i] in '\u00d7\u00f7':
                    vals[i:i + 2] = [vals[i] * vals[i + 1] if ops[i] == '\u00d7' else vals[i] / vals[i + 1]]; ops.pop(i)
                else: i += 1
            t = vals[0]
            for o, v in zip(ops, vals[1:]): t = t + v if o == '+' else t - v
            return t
        vs = [side(t) for t in part.split('=')]
        out.append(None if None in vs else all(v == vs[0] for v in vs))
    return out


# How the step where the work goes wrong shows its mistake, in our own words: (the problem's op, its two numbers, the step) -> bool.
# Everything not here has to contain a sum that is false.
SHOWS = {
    'wrong-operation': lambda op, a, t: ('\u2212' in t and '+' not in t.split('regrouped')[0]) if op == 'add' and '\u2212' in t else ('subtract' in t if op == 'add' else '+' in t or 'add the' in t),
    'right-align': lambda op, a, t: t.startswith('Line up the last digits'),
    'smaller-from-larger': lambda op, a, t: (lambda m: m and int(m[1]) > int(m[2]))(re.search(r'(\d) \u2212 (\d) =', t)),
    'whole-minus-decimal': lambda op, a, t: t.startswith('Then there’s the') and op == 'sub',
    'ignore-point': lambda op, a, t: t.startswith('So '),
    'multiply-bottoms-only': lambda op, a, t: t.startswith('Split every piece'),
    'times-as-add': lambda op, a, t: 'together' in t and op == 'mul',
    'face-value': lambda op, a, t: t.endswith(f'so it is worth {a[1]}.'),
    'ths-mixup': lambda op, a, t: re.search(r'(tenths|hundredths) is [1-9]0', t),
    'exponent-times': lambda op, a, t: re.search(r'10 \u00d7 [23]\b(?!\d)', t),
    'add-across': lambda op, a, t: ('Add the bottoms' if op == 'add' else 'Subtract the bottoms') in t,
    'subtract-tops-add-bottoms': lambda op, a, t: 'Add the bottoms' in t,
    'keep-one-denominator': lambda op, a, t: 'the tops' in t,
    'denominators-cancel': lambda op, a, t: 'cancel out' in t,
    'wholes-only': lambda op, a, t: t == f"Then the fraction: {a[0].split(' ')[-1]}.",
    'fraction-smaller-from-larger': lambda op, a, t: t.startswith('Fractions:'),
    'partial-missing': lambda op, a, t: t.startswith('Multiply the parts') and t.count('\u00d7') < len(re.findall('[1-9]', a[0])) * len(re.findall('[1-9]', a[1])),
    'parts-separately': lambda op, a, t: t.count('\u00d7') == 2,
    'borrow-skip': lambda op, a, t: f"becomes {a[0].split('.')[0]} one" in t,
    'truncate': lambda op, a, t: re.search(r'digit: [5-9]\. Leave it off', t),
    'always-up': lambda op, a, t: re.search(r'digit: [0-4]\. Round up', t),
    'own-digit': lambda op, a, t: re.search(r'digit: [0-4]\. But the 9 is big, so round up', t),
    'round-down-less': lambda op, a, t: 'take 1 away' in t,
    'double-round': lambda op, a, t: t.startswith('Start at the end'),
    'nine-no-carry': lambda op, a, t: 'the 9 rounds up to 0' in t,
    'round-both-parts': lambda op, a, t: t.startswith('Round the whole number'),
    'regroup-skip': lambda op, a, t: 'Write the' in t,
    'extra-zeros': lambda op, a, t: moved(op, a, t, 1), 'long-shift': lambda op, a, t: moved(op, a, t, 1), 'short-shift': lambda op, a, t: moved(op, a, t, -1),
    'wrong-direction': lambda op, a, t: re.search('to the (left|right)', t)[1] == ('right' if op == 'mul' else 'left'),
    'round-wrong-place': lambda op, a, t: len((re.search(r'between \d+(?:\.(\d+))? and', t)[1] or '')) != int(a[1]),
    'place-shift': lambda op, a, t: op == 'digit-ratio' or ('It is in the' in t and PLACE_AT(a) not in t),
}
def PLACE_AT(a):
    """The real place of the digit asked about: "in the tens place"."""
    w, _, f = a[0].replace(',', '').partition('.')
    names = {3: 'thousands', 2: 'hundreds', 1: 'tens', 0: 'ones', -1: 'tenths', -2: 'hundredths', -3: 'thousandths'}
    return f"in the {names[len(w) - 1 - (w + f).index(a[1])]} place"
def moved(op, a, t, off):
    if op == 'pow10': return t.count('10') - 1 == int(a[0]) + off
    k = len(a[1].replace(',', '')) - 1
    return int(re.search(r'moves (\d) place', t)[1]) == k + off


def shows(m, op, a, t):
    try: return m in SHOWS and bool(SHOWS[m](op, a, t))
    except (TypeError, ValueError): return False  # a step of another shape altogether


def claim_faults(c):
    """An advisor's work, step by step. Right work: every sum true, ending on the answer. Wrong work: every step before
    `bad` true, the mistake in that step, the answer that mistake gives, and only one of the reasons to choose from true."""
    p, bad = c['p'], []
    got, v = solve(p['spec']), js(c['value'])
    if num(c['answer']) != v: bad.append(f"says {c['answer']}, which isn't {v}")
    truth = [eqs(t) for t in c['lines']]
    if any(None in t for t in truth): bad.append(f"a sum I can't read in {c['lines']}")
    if c['right']:
        if v != got: bad.append('right work with a wrong answer')
        if any(False in t for t in truth): bad.append(f"right work with a false sum: {c['lines']}")
        return bad
    k, m, op, a = c['bad'], c['idea'], p['spec']['op'], p['spec']['args']
    if v == got: bad.append('wrong work that gets the right answer')
    if any(False in t for t in truth[:k]): bad.append(f"a false sum before the mistake: {c['lines'][:k]}")
    if fits(p, m, v) is False: bad.append(f"{v} isn't what {m} gives")
    line = c['lines'][k]
    if False not in truth[k] and not shows(m, op, a, line): bad.append(f"no sign of {m} in: {line}")
    if not any(c['answer'].rstrip('0').rstrip('.') in t or c['answer'] in t for t in c['lines'][-1:]): bad.append(f"the last step doesn't end on {c['answer']}")
    whys = c['whys']
    if len(whys) != 3 or len({w['text'] for w in whys}) != 3: bad.append(f'{len(whys)} reasons to choose from')
    if [w['idea'] for w in whys].count(m) != 1: bad.append('the true reason should be there once')
    for w in whys:
        # another reason that leads to the same answer is a second right choice only if this work shows it as well
        if w['idea'] not in (m, 'upside-down') and fits(p, w['idea'], v) and (w['idea'] not in SHOWS or shows(w['idea'], op, a, line)): bad.append(f"{w['idea']} gives {v} too")
    return bad


def sort_faults(p, got):
    """A sort's cards and lanes, worked out from the spec alone: where each card goes, what each wrong lane says, and which lanes each idea would choose."""
    if p['spec']['op'] == 'match': return match_faults(p)
    s, a, bad = p['sort'], p['spec']['args'], []
    lanes, cards, back = s['lanes'], s['cards'], p['spec']['op'] == 'scale-back'
    want = [int(x) for x in got] if back else ['<=>'.index(x) for x in got]
    if [c['lane'] for c in cards] != want: bad.append(f"the cards go to {[c['lane'] for c in cards]}, not {want}")
    if len(cards) != 3 or len(lanes) != (4 if back else 3): bad.append('three cards, and three lanes (four on the last step)')
    base, fronts = a[0], a[1:5] if back else a[1:]
    if back:
        if [l['label'] for l in lanes] != [f'× {x}' for x in fronts]: bad.append('the lanes are the numbers in front')
        if [c['label'].lower() for c in cards] != a[5:]: bad.append('the cards say what happened')
    else:
        if [c['label'] for c in cards] != [f'{x} × {base}' for x in fronts]: bad.append('the cards are the products')
        if [l['label'] for l in lanes] != [f'Less than {base}', f'The same as {base}', f'More than {base}']: bad.append('the lanes compare with the first number')
    for c in cards:
        for k, t in enumerate(c['wrong']):
            if (t == '') != (k == c['lane']): bad.append('every wrong lane says something, and the right one nothing')
            if re.search(r'\bis (less|more) than \d', t) and '?' not in t: bad.append(f'a hint that gives the lane away: {t}')
            if t and not t.endswith('?'): bad.append(f'a hint should ask something: {t}')
    def kind(x): return 'mixed' if ' ' in x else 'fraction' if '/' in x else 'decimal' if '.' in x else 'whole'
    side = [(num(x) > 1) - (num(x) < 1) for x in fronts]  # -1, 0 or 1 for each number in front
    for x in s['ideas']:
        for k, c in enumerate(cards):
            allowed, right = set(x['lanes'][k]), c['lane']
            if back:
                w = side[right]
                rule = {'scale-amount': {j for j in range(4) if side[j] == w}, 'one-changes': ({j for j in range(4) if side[j]} if w == 0 else {right, side.index(0) if 0 in side else right}),
                        'fraction-smaller': ({right} | {j for j in range(4) if side[j] > 0 and kind(fronts[j]) != 'whole'} if w < 0 else {right})}.get(x['id'])
            else:
                f, w = fronts[k], side[k]
                over = w > 0 and kind(f) in ('fraction', 'mixed')
                rule = {'times-bigger': {2} if w else {1, 2}, 'one-changes': {0, 2} if w == 0 and f != '1' else {right},
                        'fraction-smaller': {0} if over else {0, 1} if w == 0 and kind(f) == 'fraction' else {right}}.get(x['id'])
            if rule is None: bad.append(f"no rule for {x['id']}")
            elif allowed != rule: bad.append(f"{x['id']} would put card {k + 1} in {sorted(rule)}, not {sorted(allowed)}")
        if all(set(x['lanes'][k]) == {c['lane']} for k, c in enumerate(cards)): bad.append(f"{x['id']} would get everything right here")
    return bad

def flow_texts(p):
    f = (p.get('event') or {}).get('flow')
    return [x for q in f['asks'] for x in (q['q'], q['yes'], q['no'], *q['options'])] + [f['done'], f['setup']] if f else []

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
    land_seen = Counter()
    one_seen = Counter()
    plan_seen = Counter()

    def fail(p, msg):
        fails.append(f"{p['id']}: {msg}  [{p['ask']}]")

    for p in problems:
        key = (p['skill'], p['rung'])
        variety[key].add(p['sort']['brief'] + str(p['spec']['args'][0]) if p.get('sort') else p['ask'])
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
        # 2. the choices, or a sort's cards and lanes
        ch = p['choices']
        if p['entry'] == 'sort':
            for b in sort_faults(p, got):
                fail(p, b)
            for x in p['sort']['ideas']:
                trap_seen[x['id']] += 1
                trap_checked[x['id']] += 1
                mis_seen[key][x['id']] += 1
                if x['id'] not in known: fail(p, f"unknown misconception {x['id']}")
        correct = [c for c in ch if c['correct']]
        if len(correct) != 1 and p['entry'] != 'sort':
            fail(p, f'{len(correct)} correct choices')
        if len({c['label'] for c in ch}) != len(ch):
            fail(p, 'duplicate choice labels')
        if p['entry'] != 'sort':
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
        if p['entry'] not in ('choice', 'sort') and not traps:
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
            if (p['ask'] == o['ask'] and p['entry'] != 'sort') or p['entry'] != o['entry'] or p['spec']['op'] != o['op']:
                fail(p, f"not a twin of {o['ask']}")
            if p['entry'] != 'choice' and p['answer']['display'] == o['answer']:
                fail(p, f"the twin has the same answer as {o['ask']}")
            if p.get('idea') and p['idea'] not in [x['id'] for x in (p.get('sort') or {'ideas': []})['ideas']] + [t['misconception'] for t in traps] + [c.get('misconception') for c in ch]:
                fail(p, f"{p['idea']} can't show in the twin of {o['ask']}")
        # 2d. "Where does it live?": the line, the spots, and what it says about the pins
        if 'pin' in p:
            pin_seen[p['skill'], p['pin'] is not None] += 1
            for b in pin_faults(p):
                fail(p, b)
        if 'plan' in p:
            plan_seen[p['plan']['kind']] += 1
            for b in (brew_faults(p) if p.get('brew') else []) + plan_faults(p, got):
                fail(p, b)
        if 'land' in p:
            land_seen[p['skill']] += 1
            for b in land_faults(p, got):
                fail(p, b)
        if spec['op'] == 'sum-vs-one':
            one_seen['making a whole' if 'whole' in p['model']['data'] else 'one side of 1/2'] += 1
            for b in sum_one_faults(p):
                fail(p, b)
        # 3. rung limits
        for b in rung_rules(p):
            fail(p, b)
        # 4. EOU
        if spec['op'] in ('add', 'sub', 'mul', 'div') and (spec['op'], num(spec['args'][0]), num(spec['args'][1])) in EOU_SET:
            fail(p, 'Unit 3 EOU item')
        # 5. language
        texts = [p['ask'], p['say'], p['why'], *p['worked'], *[x for c in ch for x in (c['label'], c['say'], c['explain'])], *[t['explain'] for t in traps], *([x for c in p['sort']['cards'] for x in c['wrong']] if p.get('sort') else []), *flow_texts(p)]
        for t in texts:
            for b in BANNED:
                if re.search(b, t, re.I):
                    fail(p, f'banned phrase /{b}/ in: {t}')
            if re.search(ARTIFACTS, t):
                fail(p, f'number artifact in: {t}')
            if re.search(r'(^|[^\d])\.\d', t.replace('...', '')):
                fail(p, f'decimal without a leading zero in: {t}')
        # 6. read-aloud
        for t in [p['say'], p['answer']['say'], *[c['say'] for c in ch], *([x['say'] for x in p['sort']['cards'] + p['sort']['lanes']] if p.get('sort') else []), *p['spoken']]:
            if re.search(r'\d', t):
                fail(p, f'digits in read-aloud text: {t}')

    # 6b. how far along a building or a spell is (M4c)
    for x in data.get('parts', []):
        for b in part_faults(x):
            fail({'id': f"part {x['done']} of {x['need']}", 'ask': 'How far along?', 'skill': 'fest', 'rung': 1}, b)

    # 6c. the orders for Hank's wagons, and the words of story plans (M4d)
    for c in data.get('carts', []):
        q = {'id': f"wagon {c['kind']}", 'ask': c['text'], 'skill': 'plan', 'rung': c['small']}
        for b in kind_faults(c['kind'], c['text']): fail(q, b)
        a, b = num(c['vals'][0]), num(c['vals'][1])
        if (KIND_OP[c['kind']], a, b) in EOU_SET or (KIND_OP[c['kind']] in ('add', 'mul') and (KIND_OP[c['kind']], b, a) in EOU_SET): fail(q, 'Unit 3 EOU item')
        if len(marked(c['text'])[0]) > 105: fail(q, 'an order too long to read at a glance')
    for t in data.get('planWords', []):
        for b in BANNED:
            if re.search(b, t, re.I): fail({'id': 'plan words', 'ask': t, 'skill': 'plan', 'rung': 0}, f'banned phrase /{b}/ in: {t}')
        if re.search(r'\b(key ?words?|altogether means|of means)\b', t, re.I): fail({'id': 'plan words', 'ask': t, 'skill': 'plan', 'rung': 0}, 'a key word is no way to choose an operation')
    for k, x in data.get('kinds', {}).items():
        if ['add', 'sub', 'mul', 'div'][x['op']] != KIND_OP[k]: fail({'id': f'kind {k}', 'ask': x['line'], 'skill': 'plan', 'rung': 0}, 'the wrong operation')

    # 7. an advisor's finished work (M3a)
    ideas = Counter()
    for c in data.get('claims', []):
        ideas[(c['p']['skill'], c.get('idea', 'right'))] += 1
        for b in claim_faults(c):
            fail(c['p'], b)
        for t in [*c['lines'], *[w['text'] for w in c.get('whys') or []]]:
            for b in BANNED:
                if re.search(b, t, re.I): fail(c['p'], f'banned phrase /{b}/ in: {t}')
            if re.search(ARTIFACTS, t): fail(c['p'], f'number artifact in: {t}')
        for t in c['spoken']:
            if re.search(r'\d', t): fail(c['p'], f'digits in read-aloud text: {t}')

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
    print('Guesses at an answer: ' + ', '.join(f'{s} {n}' for s, n in sorted(land_seen.items())) + f"; and {len(data.get('parts', []))} ways to be partway along")
    print('Sums against 1: ' + ', '.join(f'{k} {n}' for k, n in one_seen.most_common()))
    print('Story plans: ' + ', '.join(f'{k} {n}' for k, n in plan_seen.most_common()) + f"; and {len(data.get('carts', []))} orders for the stall; {sum(SIGNS_SEEN.values())} with a missing sign; {sum(BREWS_SEEN.values())} potions cut into parts")
    print("Advisors' work: " + ', '.join(f'{s} {m} {n}' for (s, m), n in sorted(ideas.items())))
    if fails:
        print(f'\nFAILED: {len(fails)} problems')
        kinds = defaultdict(list)  # a few of each kind, so one common fault can't hide the others
        for f in fails: kinds[re.sub(r'\d[\d.,/]*', 'N', f.split(': ', 1)[-1].split('  [')[0])].append(f)
        for f in [x for k in sorted(kinds, key=lambda k: -len(kinds[k])) for x in kinds[k][:3]][:60]:
            print('  ' + f)
        sys.exit(1)
    print('\nAll checks passed.')

if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'tools/verify/out/problems.json')

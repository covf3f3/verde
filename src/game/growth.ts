/**
 * Verde · "Look What I Can Do" (the Skill Garden) and the teacher view.
 *
 * [Sean 12/18] Students see how far they've grown since they started: the realm and their math
 * grow together. One plant per skill grows with each step passed. The game never says "mastered";
 * growth is measured against the student's own start (design doc §2).
 *
 * [Sean 12/18] Behind the teacher code (a small 🔑 button; the game keeps only a fingerprint of
 * the passphrase): hard numbers per standard from realm.tally, recent wrong answers with where
 * each idea comes from, and this save's settings (skill packs, calculator, read-aloud). The numbers
 * stay on the student's Chromebook and in their own account; nothing is sent anywhere.
 */
import { GEAR, kitOf, owned } from './gear';
import { openRecord } from './guide';
import { OPENINGS } from './opens';
import { h } from './dom';
import { speaker, screen, testHook } from './ui';
import { rich } from './fracs';
import { codeMatches } from './teacher';
import { STEPS, type PlantId } from './steps';
import { SKILLS, SKILL_UNIT, PACKS, currentUnit, packOpens, packsBy, rungCaps, today } from '../math/skills';
import { schoolYear, unitOn } from '../math/calendar';
import { MISCONCEPTIONS, type Source } from '../math/misconceptions';
import type { SkillId } from '../math/problem';
import { mathPace, mistakesFixed, packsOf, skillState, restNow, stepNow, stepsPassed } from './mathmove';
import { newRealm, sites, isClaimed, type Realm, type TeacherSettings } from './realm';
import { onItsOwn, sharing, sinceWords, type MathRecord } from './player';
import { GIFTS, KEEPSAKES, collectGift, collectKeepsake, giftsWaiting, keepsakeWaiting, nextGiftStep, rewardsWaiting, rulerWithTitle, setTitle, type GiftKind, passedOn } from './rewards';
import { keepsakeIcon } from './scenes';
import { art, statuePic } from './art';
import { glints } from './sparkles';
import { EVENTS } from './events';
import { trophyCount } from './trophies';
import { LOST, PUT_OFF, UNFACED, WON, elsewhere, placesOf } from './eventcount';
import { averageMiss, averageOf } from './pins';
import { KINDS, KIND_IDS, OPS, OP_WORD, PLAN_STEPS, picksRight, planCap, planCount, planPassed, plansOf } from './plans';
import { framePic } from './planview';
import { FACTS, FACT_MARK, TABLE, TOP, divides, factState, factsGot, helper, keyOf, reviewHelp, seenFact, squares, stepFacts, tricky } from './facts';
import { LEVELS } from './beat';
import { ARENA, arenaGames, roundsOf } from './arena';
import { drumsOf, factsOf } from './sittings';
import { DRUM_LOOK, drumLook, drumWords, restOf } from './drumtime';
import { SONG_IDS } from './songs';
import { SONGS } from './songview';
import { ENOUGH, GOALS, GOALS_CHECK, GOALS_SET, MARKS } from './goals';
import { SKILL_ORDER, UNITS_SHOWN, logRows } from './log';
import { classMode } from './classview';
import { FAVORS, GATE, beforeAfter, insightOf, sharpEnough } from './insight';
import { Q } from '../math/rational';
import type { RulerChoice } from './data';

export function teacherCodeOk(pass: string): boolean {
  return codeMatches(pass, testHook()?.teacherHash);
}

export interface GrowthCtx {
  realm(): Realm;
  ruler: RulerChoice;
  commit(r: Realm): void;
  hud(): HTMLElement;
  /** The realm's own bottom bar, so the places to go are in the same spot here too (M3v). */
  bottom(tip: string, ...buttons: (HTMLElement | null)[]): HTMLElement;
  back(): void;
  player(): Promise<MathRecord | null | undefined>; // the student's shared math (M3t)
  mathId(): number | undefined; // and whose it is
  myClass(): void; // 📨 My class (M3l)
  trophies(): void; // 🏆 My Trophies (M3u)
  arena(): void; // 🏟️ the practice arena (M5)
}

const SOURCE_NAME: Record<Source, string> = { framework: 'FCPS framework', im: 'Illustrative Math', eedi: 'Eedi, approximate match', teacher: 'seen in class work', claude: 'Claude, unconfirmed' };

/** "KY.5.NBT.7 (Unit 3)" -> "NBT.7": the full code is in the detail. */
const shortStandard = (s: SkillId) => SKILLS[s].standard.replace(/^KY\.5\./, '').replace(/\s*\(.*\)$/, '');
const problems = (n: number) => `${n} ${n === 1 ? 'problem' : 'problems'}`;
const pct = (x: number, n: number) => (n ? `${Math.floor((200 * x + n) / (2 * n))}%` : '—'); // whole-number percent, integer math
const dateOf = (ms: number) => (ms ? new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '');

/** Sean's painting of a skill's plant at a stage (M3v) [Sean 12/28]: every skill starts from the same seed, sprout and young plant, then grows its own flower. */
const plantArt = (s: PlantId, stage: number): string | undefined => { const p = art().plants; return p?.[stage < 0 ? 'packet' : stage < 3 ? ['seed', 'sprout', 'young'][stage] : `${s}-${stage}`]; };
/** A plant for a skill: from a seed (no steps yet) to a flower (every step). A stage of -1 is a packet: its lesson hasn't come. */
function plant(s0: PlantId, stage: number, color: string, size = 64): string {
  const src = plantArt(s0, stage);
  if (src) return `<img class="plantpic" src="${src}" alt="" draggable="false">`;
  if (s0 === 'facts') { // a drumstick allium, a real flower: purple balls on long stems
    const ball = (x: number, y: number, r: number, dim = 0) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${dim ? '#7fae5a' : color}" stroke="${dim ? '#2f6a22' : '#5d2f96'}" stroke-width="1.2"/>${dim ? '' : [[-0.4, -0.35], [0.3, -0.5], [0.5, 0.15], [-0.1, 0.1], [-0.5, 0.4], [0.15, 0.55]].map(([a, b]) => `<circle cx="${x + a * r}" cy="${y + b * r}" r="${r * 0.17}" fill="#e2c4ff"/>`).join('')}`;
    const blade = (dx: number, top: number) => `<path d="M32 56Q${32 + dx * 0.3} ${top + 8} ${32 + dx} ${top}Q${32 + dx * 0.62} ${top + 14} 35 56Z" fill="#5faa45" stroke="#2f6a22" stroke-width="1"/>`, stem = (x: number, y: number) => `<path d="M32 56Q32 ${(56 + y) / 2} ${x} ${y}" stroke="#4f9438" stroke-width="2.2" fill="none"/>`;
    const heads: [number, number, number][] = stage >= 5 ? [[32, 13, 8], [18, 22, 6.5], [46, 20, 6.5]] : stage === 4 ? [[32, 20, 5], [21, 28, 4], [43, 27, 4]] : [];
    return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" class="plantpic" aria-hidden="true"><ellipse cx="32" cy="58" rx="20" ry="5" fill="#6b3d1e"/>${heads.map(([x, y]) => stem(x, y)).join('')}${[-17, -9, 9, 17].map((dx, k) => blade(dx, k % 3 ? 26 : 34)).join('')}${heads.map(([x, y, q]) => ball(x, y, q, stage === 4 ? 1 : 0)).join('')}</svg>`;
  }
  const leaf = (x: number, y: number, r: number) => `<path d="M0 0c6-8 20-8 24 0-4 8-18 8-24 0z" transform="translate(${x} ${y}) rotate(${r})" fill="#7fd36b" stroke="#2f6a22" stroke-width="1.5"/>`;
  let s = '<ellipse cx="32" cy="58" rx="20" ry="5" fill="#6b3d1e"/>';
  if (stage <= 0) s += '<ellipse cx="32" cy="51" rx="7" ry="9" fill="#d9a45b" stroke="#6b3d1e" stroke-width="1.5" transform="rotate(-20 32 51)"/><path d="M29 46q2-3 5-2" stroke="#fff3d6" stroke-width="1.5" fill="none" stroke-linecap="round"/>';
  else {
    const top = 54 - stage * 8;
    s += `<path d="M32 56V${top}" stroke="#3f8a2c" stroke-width="3" stroke-linecap="round"/>`;
    if (stage >= 1) s += leaf(32, 50, -150) + leaf(32, 50, -30);
    if (stage >= 3) s += leaf(32, 38, -160) + leaf(32, 34, -20);
    if (stage === 4) s += `<ellipse cx="32" cy="${top - 2}" rx="5" ry="7" fill="${color}" stroke="#2f6a22" stroke-width="1.5"/>`;
    if (stage >= 5) s += [0, 72, 144, 216, 288].map((a) => `<ellipse cx="32" cy="${top - 8}" rx="5" ry="9" fill="${color}" stroke="#6b3d1e" stroke-width="1" transform="rotate(${a} 32 ${top})"/>`).join('') + `<circle cx="32" cy="${top}" r="4.5" fill="#ffd57a" stroke="#6b3d1e"/>`;
  }
  return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true">${s}</svg>`;
}
const stageOf = (passed: number, total: number) => (passed >= total ? 5 : Math.min(4, Math.round((passed * 5) / total)));

/** A star flower for each step: gold once it's passed, stone until then, and ringed on the step being worked on. The star stays in the page as text under its picture. */
const starFlower = (kind: 'got' | 'now' | 'later'): HTMLElement => {
  const char = kind === 'got' ? '★' : kind === 'now' ? '✦' : '☆', src = art().plants?.[kind === 'got' ? 'star' : 'stone'];
  return h('span', { class: `sf ${src ? 'painted' : ''} ${kind}`, style: src ? `background-image:url("${src}")` : undefined }, char);
};
const stars = (passed: number, total: number, now: number | null): HTMLElement[] => Array.from({ length: total }, (_, i) => starFlower(i < passed ? 'got' : i + 1 === now ? 'now' : 'later'));

/** The realm's growth since day 1. */
function realmGrowth(r: Realm, ruler: RulerChoice): { chips: string[]; words: string } {
  const t = r.towns[0];
  const startCitizens = 4 + (ruler.talents.includes('beloved') ? 1 : 0);
  const built = r.towns.reduce((n, x) => n + x.built.length, 0);
  const spots = sites(r).filter((s) => isClaimed(r, s)).length;
  const solved = Object.values(r.tally).flat().reduce((n, row) => n + row[0] + row[1] + row[2], 0);
  const fixed = mistakesFixed(r), quickFacts = factsGot(r.facts);
  const chips = [
    `☀️ Day 1 → Day ${r.day}`,
    t ? `👥 ${startCitizens} → ${r.towns.reduce((n, x) => n + x.citizens, 0)} citizens` : '🌱 Your first town is still a Seedling',
    t ? `🏛️ 1 → ${built} ${built === 1 ? 'building' : 'buildings'}` : '',
    spots ? `🪚 ${spots} ${spots === 1 ? 'spot' : 'spots'} claimed` : '',
    `✔️ ${solved} ${solved === 1 ? 'problem' : 'problems'} solved`,
    fixed ? `🔁 ${fixed} ${fixed === 1 ? 'mistake' : 'mistakes'} fixed` : '',
    r.insight?.wrong[0] ? `👁️ ${r.insight.wrong[0]} ${r.insight.wrong[0] === 1 ? 'mistake' : 'mistakes'} caught` : '',
    quickFacts ? `🥁 ${quickFacts} ${quickFacts === 1 ? 'fact comes' : 'facts come'} back right away` : '',
    r.pins?.close ? `📍 ${r.pins.close} close ${r.pins.close === 1 ? 'pin' : 'pins'}` : '',
  ].filter(Boolean);
  // Seven or eight of them don't fit one line in full, so they say less (M4b1) [Sean 12/29: the row ran off the edge]. 🔊 still reads every word.
  const shown = chips.length > 6 ? chips.map((c) => c.replace('Day 1 → ', '').replace(/ (claimed|solved)$/, '').replace(/ (facts?) comes? back right away$/, ' quick $1').replace(/1 → (\d+ buildings?)$/, '$1')) : chips;
  if (chips.length > 8) shown.splice(0, shown.length, ...shown.map((c) => c.replace(/ mistakes? (fixed|caught)$/, ' $1').replace(/ close (pins?)$/, ' $1')));
  return { chips: shown, words: `Since ${(r.math?.realms ?? 1) > 1 ? 'you started' : 'day 1'}: ${chips.map((c) => c.replace(/^\S+ /, '').replace('→', 'to')).join('. ')}.` };
}

/* ---------------------------------------------------------------- the student's screen */

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The title the ruler wears: tap to try the next one earned (or none). */
function titleButton(ctx: GrowthCtx, r: Realm): HTMLElement | null {
  if (!r.keepsakes.length) return null;
  const order = [null, ...r.keepsakes], next = order[(order.indexOf(r.title) + 1) % order.length];
  const now = rulerWithTitle(ctx.ruler.title, ctx.ruler.name, r.title);
  return h('button', { type: 'button', class: 'quiet titlebtn', title: 'Change your title', 'aria-label': `Your title: ${now}. Tap to change it.`,
    on: { click: () => { ctx.commit(setTitle(ctx.realm(), next)); growthScreen(ctx); } } }, '👑 ', r.title ? h('span', { class: 'whose' }, `${ctx.ruler.title} ${ctx.ruler.name} `) : null, r.title ? KEEPSAKES[r.title].title : now);
}

/** The page of plants on screen: null until the student picks one, and then the unit the class is in comes first (or the first one with a reward waiting). */
let unitPage: number | null = null;

export function growthScreen(ctx: GrowthCtx, unit: number | null = null): void {
  const r = ctx.realm(), packs = packsOf(r), caps = rungCaps(packs), rewards = (n: number) => SKILL_ORDER.filter((s) => SKILL_UNIT[s] === n).reduce((k, s) => k + giftsWaiting(r, s) + (keepsakeWaiting(r, s) ? 1 : 0), 0);
  unitPage = unit ?? unitPage;
  const now0 = currentUnit(SKILL_ORDER.filter((s) => caps[s] > 0)), page = unitPage ?? (rewards(now0) ? now0 : UNITS_SHOWN.find((n) => rewards(n)) ?? now0), shown = SKILL_ORDER.filter((s) => SKILL_UNIT[s] === page);
  const growth = realmGrowth(r, ctx.ruler);
  const cards = shown.map((s) => {
    const total = SKILLS[s].rungs.length, info = STEPS[s], open = caps[s] > 0;
    const passed = stepsPassed(r, s), now = open ? stepNow(r, s) : null;
    const gifts = giftsWaiting(r, s), keep = keepsakeWaiting(r, s);
    const waiting = keep ? ' A keepsake is waiting.' : gifts ? ` ${plural(gifts, 'gift is', 'gifts are')} waiting.` : '';
    const words = open ? `${info.name}. ${passed} of ${total} steps done.${now ? ` Working on step ${now}: I can ${info.steps[now - 1][0]}` : ''}${waiting}` : `${info.name}. This one opens when your class gets there.`;
    return h('button', { type: 'button', class: `skillcard ${open ? '' : 'closed'}`, 'aria-label': words, on: { click: () => (open || gifts || keep ? skillScreen(ctx, s) : undefined) } },
      keep || gifts ? h('span', { class: 'giftchip', 'aria-hidden': 'true' }, keep ? '🏆' : `🎁${gifts}`) : null,
      h('span', { class: 'sprout', 'aria-hidden': 'true' }),
      h('b', { class: info.name.length > 24 ? 'long' : '' }, info.name),
      open ? h('span', { class: 'stars', 'aria-hidden': 'true' }, ...stars(passed, total, now)) : null,
      h('small', null, open ? (now ? `Now: step ${now}` : `All ${total} steps`) : 'Opens when your class gets there'));
  });
  cards.forEach((c, i) => { (c.querySelector('.sprout') as HTMLElement).innerHTML = plant(shown[i], caps[shown[i]] > 0 ? stageOf(stepsPassed(r, shown[i]), SKILLS[shown[i]].rungs.length) : -1, STEPS[shown[i]].color, 56); });
  if (r.facts) { // the math facts' plant is on every page, once the drums have started: they go with every unit
    const total = STEPS.facts.steps.length, passed = passedOn(r, 'facts'), gifts = giftsWaiting(r, 'facts'), keep = keepsakeWaiting(r, 'facts'), got = `${factsGot(r.facts)} of ${TABLE} facts`;
    const c = h('button', { type: 'button', class: 'skillcard factcard', 'aria-label': `Math facts, from the drums. ${passed} of ${total} steps done. ${got} come back right away.${keep ? ' A keepsake is waiting.' : gifts ? ` ${plural(gifts, 'gift is', 'gifts are')} waiting.` : ''}`, on: { click: () => skillScreen(ctx, 'facts') } },
      keep || gifts ? h('span', { class: 'giftchip', 'aria-hidden': 'true' }, keep ? '🏆' : `🎁${gifts}`) : null, h('span', { class: 'sprout', 'aria-hidden': 'true' }), h('b', null, '🥁 Math facts'), h('span', { class: 'stars', 'aria-hidden': 'true' }, ...stars(passed, total, passed < total ? passed + 1 : null)), h('small', null, got));
    (c.querySelector('.sprout') as HTMLElement).innerHTML = plant('facts', stageOf(passed, total), STEPS.facts.color, 56);
    cards.push(c);
  }
  // A page of plants for each unit (M3k): every unit's skills on one screen wouldn't fit much longer.
  const pages = h('div', { class: 'titles unitpages', role: 'group', 'aria-label': 'Units' }, ...UNITS_SHOWN.map((n) => { const k = rewards(n); return h('button', { type: 'button', class: `pill ${n === page ? 'on' : ''}`, 'aria-pressed': String(n === page), 'aria-label': `Unit ${n}${k ? `, ${plural(k, 'reward', 'rewards')} waiting` : ''}`, on: { click: () => growthScreen(ctx, n) } }, `🌿 Unit ${n}`, k ? h('span', { class: 'unitgift', 'aria-hidden': 'true' }, ` 🎁${k}`) : null); }));
  const waiting = rewardsWaiting(r);
  const intro = waiting
    ? `🎁 ${plural(waiting, 'reward is', 'rewards are')} waiting for steps you passed. Tap a plant with 🎁 or 🏆 to collect.`
    : 'Every star is a step you passed since you started. Tap a plant to see its steps.';
  screen('play growth', ctx.hud(),
    h('div', { class: `growthbody ${r.keepsakes.length ? 'titled' : ''}` },
      h('h2', { class: 'ribbon' }, '🌱 Look What I Can Do', speaker(() => `Look what I can do. ${growth.words} ${intro.replace('🎁 ', '')}`), titleButton(ctx, r)),
      h('button', { type: 'button', class: 'quiet trophybtn', 'aria-label': `My trophies: ${trophyCount(r)} so far`, on: { click: () => ctx.trophies() } }, '🏆 My Trophies', h('em', null, String(trophyCount(r)))),
      r.teacher.noPlans && !planCount(r) ? null : h('button', { type: 'button', class: 'quiet trophybtn plansbtn', 'aria-label': `Story plans: ${planPassed(r)} of ${PLAN_STEPS.length} steps done`, on: { click: () => plansScreen(ctx) } }, '🧩 ', h('span', { class: 'storyword' }, 'Story '), h('span', null, 'plans'), h('em', null, `${planPassed(r)} of ${PLAN_STEPS.length}`)),
      h('div', { class: `realmstrip ${growth.chips.length > 5 ? 'many' : ''}` }, ...growth.chips.map((c) => h('span', null, c))),
      h('div', { class: 'pagehead' }, h('p', { class: `lead ${waiting ? 'giftline' : ''}` }, intro), pages),
      h('div', { class: `skillgrid ${cards.length > 8 ? 'nine' : ''}` }, ...cards)),
    ctx.bottom('You are not racing anyone. You are beating your own best.',
      arenaGames(r).length ? h('button', { class: 'quiet arenabtn', type: 'button', on: { click: () => ctx.arena() } }, '🏟️ Practice') : null,
      classMode() === 'off' ? null : h('button', { class: 'quiet teacherkey classkey', type: 'button', on: { click: () => ctx.myClass() } }, '📨 My class'),
      h('button', { class: 'quiet teacherkey', type: 'button', 'aria-label': 'Teacher view', on: { click: () => unlock(ctx) } }, '🔑 Teacher')));
}

/** One skill's steps, like a page of the class checklist. Gifts for passed steps are collected here. */
function skillScreen(ctx: GrowthCtx, s: PlantId, note = ''): void {
  const r = ctx.realm(), info = STEPS[s], total = info.steps.length;
  const drums = s === 'facts', passed = passedOn(r, s), now = drums ? (passed < total ? passed + 1 : null) : stepNow(r, s), dates = drums ? (r.facts?.steps ?? []) : r.steps[s] ?? [];
  const giftStep = nextGiftStep(r, s), collected = r.gifts[s] ?? 0;
  const rows = info.steps.map(([can, ex], i) => {
    const n = i + 1, done = n <= passed, here = n === now;
    const flower = starFlower(done ? 'got' : here ? 'now' : 'later'), status = done && here ? 'Practicing again' : done ? dateOf(dates[i]) || 'Done' : here ? 'Working on it' : 'Coming up';
    const gift = n === giftStep
      ? h('button', { class: 'go collect', type: 'button', 'aria-label': `Collect the gift for step ${n}`, on: { click: () => giftPanel(ctx, s) } }, '🎁 Collect')
      : done && n > collected ? h('small', null, '🎁 waiting') : null;
    const words = `Step ${n}. I can ${can} For example: ${ex} ${done && here ? 'Done, and practicing it again.' : done ? 'Done.' : here ? 'Working on it now.' : 'Coming up.'}${gift ? ' A gift is waiting.' : ''}`;
    // Beside each step, the plant as it looks once that step is passed: in color when it is, a shadow of what's coming when it isn't.
    const grown = h('span', { class: `stepplant ${done ? '' : 'ahead'}`, 'aria-hidden': 'true' });
    grown.innerHTML = plant(s, stageOf(n, total), info.color, 50);
    return h('div', { class: `steprow ${here ? 'now' : done ? 'done' : 'later'}` },
      h('span', { class: 'stepgrow' }, grown, h('span', { class: 'stepn' }, String(n))),
      h('div', { class: 'stepwords' }, h('b', null, 'I can… ', ...rich(can)), h('span', null, ...rich(ex))),
      h('span', { class: 'stepstar' }, flower, h('span', { class: 'stepsay' }, h('span', null, status), gift ?? (drums && !done ? h('small', null, `${stepFacts(r.facts, n).join(' of ')} facts`) : null))),
      speaker(() => words, `Read step ${n} aloud`));
  });
  const face = h('div', { class: 'bigplant' });
  face.innerHTML = plant(s, stageOf(passed, total), info.color, keepsakeWaiting(r, s) ? 110 : 150);
  const intro = note || (drums ? `${factsGot(r.facts)} of ${TABLE} facts come back right away. They grow when you play the drums, at any pace.` : '') || `${passed} of ${total} steps done. Each one is built out of the one before it.`;
  const keep = keepsakeWaiting(r, s)
    ? h('button', { class: 'go collect', type: 'button', on: { click: () => keepsakePanel(ctx, s) } }, '🏆 Collect your keepsake') : null;
  screen('play growth', ctx.hud(),
    h('div', { class: 'growthbody steps2' },
      h('h2', { class: 'ribbon' }, `${drums ? '🥁' : '🌱'} My math steps · ${info.name}`, speaker(() => `My math steps: ${info.name}. ${intro}`)),
      h('div', { class: 'steplayout' }, h('div', { class: 'plantcol' }, face, h('p', { class: `lead ${note ? 'giftnote' : ''}`, role: note ? 'status' : null }, intro), keep), h('div', { class: `steplist ${rows.length > 6 ? 'six seven' : rows.length > 5 ? 'six' : ''}` }, ...rows))),
    ctx.bottom('You are not racing anyone. You are beating your own best.',
      h('button', { class: 'quiet backbtn', type: 'button', on: { click: () => growthScreen(ctx) } }, '◀ My plants')));
}

/** Story plans (M4d): their own steps, like a skill's. Choosing what a story needs is counted apart from solving it, so it has no plant and no unit. */
const PLAN_FACE = ['share', 'fit', 'fit', 'part', 'area'] as const;
function plansScreen(ctx: GrowthCtx): void {
  const r = ctx.realm(), s = plansOf(r), total = PLAN_STEPS.length, passed = planPassed(r), cap = planCap(packsOf(r)), now = passed >= total ? null : Math.min(s.skill.rung, cap);
  const rows = PLAN_STEPS.map((x, i) => {
    const n = i + 1, done = n <= passed, here = n === now, shut = n > cap;
    const status = done && here ? 'Practicing again' : done ? dateOf(s.steps[i]) || 'Done' : here ? 'Working on it' : shut ? 'Opens later' : 'Coming up', words = `Step ${n}. I can ${x.can} For example: ${x.example} ${status}.`;
    const pic = h('span', { class: `stepplant planface ${done ? '' : 'ahead'}`, 'aria-hidden': 'true' });
    pic.innerHTML = framePic(PLAN_FACE[i], { stuff: (['coin', 'wood', 'drink', 'rope', 'plain'] as const)[i], people: ctx.ruler.people });
    return h('div', { class: `steprow planrow ${here ? 'now' : done ? 'done' : 'later'}` }, h('span', { class: 'stepgrow' }, pic, h('span', { class: 'stepn' }, String(n))),
      h('div', { class: 'stepwords' }, h('b', null, 'I can… ', ...rich(x.can)), h('span', null, ...rich(x.example))),
      h('span', { class: 'stepstar' }, starFlower(done ? 'got' : here ? 'now' : 'later'), h('span', { class: 'stepsay' }, h('span', null, status))), speaker(() => words, `Read step ${n} aloud`));
  });
  const n = planCount(r), intro = n ? `${plural(n, 'plan', 'plans')} built, and ${plural(s.golden, 'golden one', 'golden ones')}: the plan and the answer, both right the first time.` : 'Before you solve a story, pick what tells it: a picture or a sentence. That’s a plan.';
  screen('play growth', ctx.hud(),
    h('div', { class: 'growthbody steps2' },
      h('h2', { class: 'ribbon' }, '🧩 My story plans', speaker(() => `My story plans. ${intro}`)),
      h('p', { class: 'lead' }, intro),
      h('div', { class: 'steplist planlist' }, ...rows)),
    ctx.bottom('You are not racing anyone. You are beating your own best.', h('button', { class: 'quiet backbtn', type: 'button', on: { click: () => growthScreen(ctx) } }, '◀ My plants')));
}

/* ---------------------------------------------------------------- collecting rewards [Sean 12/18] */

/** A panel over the screen, with its own 🔊 and a way out. */
function panel(label: string, ...kids: (HTMLElement | string | null)[]): HTMLElement {
  const box = h('div', { class: 'giftpanel', role: 'dialog', 'aria-label': label }, ...kids);
  document.querySelector('#stage .screen')?.append(box);
  return box;
}

/** Pick a gift for the next step passed: first a look back at what that step was. */
function giftPanel(ctx: GrowthCtx, s: PlantId): void {
  const r = ctx.realm(), n = nextGiftStep(r, s);
  if (!n) return;
  const [can, ex] = STEPS[s].steps[n - 1];
  const kinds: GiftKind[] = ['gold', 'wood', 'food'];
  const offer = kinds.map((k) => `${GIFTS[k].amount} ${GIFTS[k].word}`);
  const words = `A gift for step ${n} of ${STEPS[s].name}. You passed: I can ${can} For example: ${ex} Pick one for your realm: ${offer[0]}, ${offer[1]}, or ${offer[2]}.`;
  const box = panel('Pick a gift',
    h('h3', null, `🎁 A gift for step ${n}`, speaker(() => words, 'Read the gift aloud')),
    h('p', null, 'You passed: ', h('b', null, 'I can… ', ...rich(can))),
    h('p', { class: 'small' }, 'For example: ', ...rich(ex)),
    h('p', null, 'Pick one for your realm:'),
    h('div', { class: 'giftbtns' }, ...kinds.map((k) => h('button', { class: 'go', type: 'button', on: { click: () => {
      ctx.commit(collectGift(ctx.realm(), s, k));
      skillScreen(ctx, s, `🎁 ${GIFTS[k].amount} ${GIFTS[k].word} went into your stores, for step ${n}.`);
    } } }, `${GIFTS[k].icon} ${GIFTS[k].amount} ${GIFTS[k].word}`))),
    h('button', { class: 'quiet', type: 'button', on: { click: () => box.remove() } }, '✕ Not now'));
}

/** Every step of a skill passed: its keepsake for the town, and a title. */
function keepsakePanel(ctx: GrowthCtx, s: PlantId): void {
  const r = ctx.realm(), k = KEEPSAKES[s], town = r.towns[0]?.name;
  const where = town ? `It will stand in ${town}` : 'It will stand in your first town';
  const title = rulerWithTitle(ctx.ruler.title, ctx.ruler.name, s);
  const words = `Every step of ${STEPS[s].name} is passed. Your keepsake is a ${k.name}. ${where}. It comes with a title: ${title}.`;
  const pic = h('div', { class: 'keepsakepic' });
  pic.innerHTML = keepsakeIcon({ color: STEPS[s].color, pic: statuePic(s) }, 110);
  glints(pic, 7, { w: 110, h: 118 }); // it twinkles here, as it will in town
  const box = panel('Your keepsake',
    h('h3', null, `🏆 Every step of ${STEPS[s].name}!`, speaker(() => words, 'Read the keepsake aloud')),
    pic,
    h('p', null, `Your keepsake: a ${k.name}. ${where}.`),
    h('p', null, 'It comes with a title: ', h('b', null, title)),
    h('div', { class: 'giftbtns' },
      h('button', { class: 'go', type: 'button', on: { click: () => {
        const had = ctx.realm().title;
        ctx.commit(collectKeepsake(ctx.realm(), s));
        skillScreen(ctx, s, had ? `🏆 The ${k.name} is yours. To wear its title, tap 👑 on Look What I Can Do.` : `🏆 The ${k.name} is yours, and so is the title: ${title}.`);
      } } }, '🏆 Collect it'),
      h('button', { class: 'quiet', type: 'button', on: { click: () => box.remove() } }, '✕ Not now')));
}

/* ---------------------------------------------------------------- the teacher code */

function unlock(ctx: GrowthCtx): void {
  const input = h('input', { type: 'password', class: 'teacherpass', autocomplete: 'off', 'aria-label': 'Teacher passphrase', placeholder: 'Teacher passphrase' });
  const msg = h('p', { class: 'warn', role: 'status' });
  const tryIt = () => {
    if (teacherCodeOk(input.value)) { teacherScreen(ctx, 'numbers'); return; }
    msg.textContent = '🔒 That isn’t the teacher code.';
    input.select();
  };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); tryIt(); } });
  const box = h('div', { class: 'unlock', role: 'dialog', 'aria-label': 'Teacher code' },
    h('h3', null, '🔑 Teacher view'),
    h('p', null, 'For teachers: type the passphrase.'),
    input, msg,
    h('div', { class: 'cardbtns' }, h('button', { class: 'go', type: 'button', on: { click: tryIt } }, '🔓 Open'),
      h('button', { class: 'quiet', type: 'button', on: { click: () => box.remove() } }, '✕ Close')));
  document.querySelector('#stage .screen')?.append(box);
  setTimeout(() => input.focus(), 0);
}

/** Who has these numbers (M3l): the student's own Chromebook and account, and their teacher's class book once they've joined one. */
const whereKept = (r: Realm) => (r.myClass ? `These numbers are on this Chromebook, in the student’s own account, and in the class book of ${r.myClass.info.name} once they’re sent.` : 'These numbers stay on this Chromebook and in the student’s own account.');
type TeacherTab = 'log' | 'goals' | 'plans' | 'numbers' | 'events' | 'mistakes' | 'line' | 'facts' | 'insight' | 'settings';
/** Which counts the numbers show, once a save has both: since second tries started showing their steps, or all days. */
let allDays: boolean | null = null;

const TEACHER_SAYS: Record<TeacherTab, string> = {
  log: 'Log: this student’s numbers in the order the January data log asks for them.',
  numbers: 'Numbers for each skill: the step now, how many problems, and how many were right on the first try, right on the second try, done with help, missed, or won back.',
  events: 'Events: the problems that came with events, counted apart, so you can compare them with the same skills everywhere else.',
  mistakes: 'Mistakes: the ideas that wrong answers fit, and the answers that fit no idea the game knows.',
  goals: `Goals: whether Verde is working for this student, by the goals set on ${GOALS_SET}.`,
  plans: 'Plans: what each story needed, and what the student picked first, apart from solving it.',
  line: 'Pins: how close the pins land when a problem starts with where a number lives.',
  facts: 'Facts: which multiplication facts come back right away in the rhythm battles, and how the rhythm goes, counted apart.',
  insight: 'Insight: how often the student catches an advisor’s mistake, and trusts right work.',
  settings: 'Settings for this student: skill packs, the calculator, reading each problem aloud, the number line, and advisors’ work to check.',
};

function teacherScreen(ctx: GrowthCtx, tab: TeacherTab, open: SkillId | null = null): void {
  const r = ctx.realm();
  const tabs = h('div', { class: 'titles tabs' },
    h('button', { type: 'button', class: `pill ${tab === 'numbers' ? 'on' : ''}`, on: { click: () => teacherScreen(ctx, 'numbers') } }, '📊 Numbers'),
    h('button', { type: 'button', class: `pill ${tab === 'log' ? 'on' : ''}`, on: { click: () => teacherScreen(ctx, 'log') } }, '📋 Log'),
    h('button', { type: 'button', class: `pill ${tab === 'goals' ? 'on' : ''}`, on: { click: () => teacherScreen(ctx, 'goals') } }, '🎯 Goals'),
    h('button', { type: 'button', class: `pill ${tab === 'events' ? 'on' : ''}`, on: { click: () => teacherScreen(ctx, 'events') } }, '🎲 Events'),
    h('button', { type: 'button', class: `pill ${tab === 'mistakes' ? 'on' : ''}`, on: { click: () => teacherScreen(ctx, 'mistakes') } }, '🔍 Mistakes'),
    h('button', { type: 'button', class: `pill ${tab === 'plans' ? 'on' : ''}`, on: { click: () => teacherScreen(ctx, 'plans') } }, '🧩 Plans'),
    h('button', { type: 'button', class: `pill ${tab === 'line' ? 'on' : ''}`, on: { click: () => teacherScreen(ctx, 'line') } }, '📍 Pins'),
    h('button', { type: 'button', class: `pill ${tab === 'facts' ? 'on' : ''}`, on: { click: () => teacherScreen(ctx, 'facts') } }, '🥁 Facts'),
    h('button', { type: 'button', class: `pill ${tab === 'insight' ? 'on' : ''}`, on: { click: () => teacherScreen(ctx, 'insight') } }, '👁️ Insight'),
    h('button', { type: 'button', class: `pill ${tab === 'settings' ? 'on' : ''}`, on: { click: () => teacherScreen(ctx, 'settings') } }, '⚙️ Settings'));
  const time = drumsOf(r), look = drumLook(time) && tab !== 'log' ? `🥁 Worth a look: ${drumWords(time)}` : ''; // on every tab, so nobody has to go looking for it (M5h). The Log has the numbers themselves, and has to fit in a photo
  const body = tab === 'goals' ? goalTab(r) : tab === 'plans' ? planTab(r) : tab === 'log' ? logTab(r) : tab === 'numbers' ? numbers(ctx, r, open) : tab === 'events' ? events(r) : tab === 'mistakes' ? mistakes(r) : tab === 'line' ? pinTab(r) : tab === 'facts' ? factTab(r) : tab === 'insight' ? checkTab(r, ctx.ruler) : settings(ctx, r);
  screen(`play teacher ${tab === 'log' || tab === 'goals' ? 'nameless' : ''}`, ctx.hud(),
    h('div', { class: 'growthbody' },
      h('div', { class: 'teacherhead' }, h('h2', null, '🔑 Teacher', speaker(() => `Teacher view. ${look.replace('🥁 ', '')} ${TEACHER_SAYS[tab]} ${whereKept(r)}`)), tabs),
      look ? h('p', { class: 'drumlook' }, look) : null,
      body),
    h('footer', { class: 'bar' },
      h('p', { class: 'tip' }, `${tab === 'line' || tab === 'facts' || tab === 'plans' || tab === 'goals' || tab === 'insight' || tab === 'settings' || tab === 'log' ? '' : 'Each problem counts once: first try, second try, with 💡 help, or missed after two tries. “Won back” counts the new problem tried after a miss. '}${whereKept(r)}`),
      h('button', { class: 'go big', type: 'button', on: { click: () => growthScreen(ctx) } }, '🔒 Close')));
}

/** The counts since the save's new series began (M2m), or since day 1. */
function tallyShown(r: Realm): { tally: Realm['tally']; since: number | null } {
  if (!r.before) return { tally: r.tally, since: null };
  const old = r.before.tally, fresh: Realm['tally'] = {};
  let any = false;
  for (const s of SKILL_ORDER) {
    fresh[s] = (r.tally[s] ?? []).map((row, i) => row.map((n, k) => { const d = Math.max(0, n - (old[s]?.[i]?.[k] ?? 0)); any ||= d > 0; return d; }));
  }
  return (allDays ?? !any) ? { tally: r.tally, since: null } : { tally: fresh, since: r.before.day };
}

function numbers(ctx: GrowthCtx, r: Realm, open: SkillId | null): HTMLElement {
  const { tally, since } = tallyShown(r);
  const caps = rungCaps(packsOf(r));
  const head = h('tr', null, ...['Skill', 'Standard', 'Step now', 'Problems', '1st try', '2nd try', '💡 Help', 'Missed', '🔁 Won back', '🧮 On'].map((x) => h('th', null, x)));
  const row = (s: SkillId) => {
    const t = (tally[s] ?? []).reduce((a, row) => a.map((v, i) => v + (row[i] ?? 0)), [0, 0, 0, 0, 0]);
    const w = r.wins?.[s] ?? [0, 0, 0];
    const n = t[0] + t[1] + t[2] + t[3];
    const st = skillState(r, s), total = SKILLS[s].rungs.length;
    return h('tr', { class: `${open === s ? 'on' : ''} ${caps[s] ? '' : 'closedrow'}`, tabindex: '0', role: 'button', on: { click: () => teacherScreen(ctx, 'numbers', open === s ? null : s), keydown: (e) => { if ((e as KeyboardEvent).key === 'Enter') teacherScreen(ctx, 'numbers', open === s ? null : s); } } },
      h('td', null, h('b', null, STEPS[s].name)), h('td', null, h('small', null, shortStandard(s))),
      h('td', null, caps[s] ? `${st.rung} of ${total}` : 'closed', restMark(r, s)),
      h('td', null, String(n)), h('td', null, pct(t[0], n)), h('td', null, pct(t[1], n)), h('td', null, pct(t[2], n)), h('td', null, pct(t[3], n)), h('td', null, w[0] + w[1] ? `${w[0]} of ${w[0] + w[1]}` : '—'), h('td', null, n ? String(t[4]) : '—'));
  };
  const rows = [...UNITS_SHOWN].reverse().flatMap((n) => [h('tr', { class: 'unitrow' }, h('td', { colspan: '10' }, `Unit ${n}`)), ...SKILL_ORDER.filter((s) => SKILL_UNIT[s] === n).map(row)]); // the unit being taught comes first
  const show = (all: boolean) => () => { allDays = all; teacherScreen(ctx, 'numbers', open); };
  const scope = r.before ? h('div', { class: 'tscope' },
    h('button', { type: 'button', class: `pill ${since !== null ? 'on' : ''}`, 'aria-pressed': String(since !== null), on: { click: show(false) } }, `Since day ${r.before.day}`),
    h('button', { type: 'button', class: `pill ${since === null ? 'on' : ''}`, 'aria-pressed': String(since === null), on: { click: show(true) } }, 'All days'),
    h('p', { class: 'note' }, `Since day ${r.before.day}, the first steps open after a miss, so second tries are easier. Compare those counts apart.`)) : null;
  const table = h('div', { class: 'tcounts' }, scope, h('table', { class: 'tstats' }, h('thead', null, head), h('tbody', null, ...rows)));
  const passed = SKILL_ORDER.reduce((n, s) => n + stepsPassed(r, s), 0), gifts = SKILL_ORDER.reduce((n, s) => n + (r.gifts[s] ?? 0), 0);
  const visits = `Look What I Can Do: opened ${plural(r.visits, 'time', 'times')}. Gifts collected for ${gifts} of ${plural(passed, 'step', 'steps')} passed; ${plural(r.keepsakes.length, 'keepsake', 'keepsakes')}.`;
  const pace = mathPace(r), rd = r.reading ?? [0, 0, 0, 0], reads = rd.reduce((a, b) => a + b, 0);
  const dose = `Day ${r.day}. Math moves a game day: ${pace.days ? `${pace.week.toDecimal(1)} over the last ${plural(pace.days, 'day', 'days')}, ` : ''}${pace.all.toDecimal(1)} since day 1 (the design aims for about 2).${(r.math?.realms ?? 1) > 1 ? ` The skill counts cover all ${r.math!.realms} realms this student has planted.` : ''}`;
  const reading = reads ? ` Reading (KY RL.5.1, Old Man Chekhovsky): ${rd[0]} right first try, ${rd[1]} second try, ${rd[2]} with help, ${rd[3]} missed.` : '';
  const f = r.forms, forms = f ? ` Right fraction answers: ${f[0]} already in simplest form, ${f[1]} simplified after the reminder, ${f[2]} with the hint, ${f[3]} shown. (The amount is what counts toward a step.)` : '';
  return h('div', { class: `tnumbers ${open ? 'opened' : ''}` }, table, open ? detail(r, open, tally) : h('div', null, h('p', { class: 'note small' }, 'Tap a skill for each step and its recent wrong answers.'), h('p', { class: 'note small visits' }, `${visits} ${dose}${reading}${forms}`)));
}

/** A resting skill's mark beside its step: 😴 and the day of its next check (math/rest.ts). */
function restMark(r: Realm, s: SkillId): HTMLElement | null {
  const x = restNow(r, s);
  return x.state === 'awake' ? null : h('small', { class: 'restmark', title: 'Resting: it comes back for a check' }, x.state === 'due' ? ' 😴 check due' : ` 😴 to ${monthDay(x.due!)}`);
}

function logTab(r: Realm): HTMLElement {
  const rows = logRows(r), resting = SKILL_ORDER.map((s) => ({ s, x: restNow(r, s) })).filter(({ x }) => x.state !== 'awake');
  const rests = resting.length ? resting.map(({ s, x }) => `${STEPS[s].name} (${x.state === 'due' ? 'check due' : monthDay(x.due!)})`).join(', ') : 'none yet';
  return h('div', { class: 'tlog' },
    h('p', { class: 'note' }, 'Write these in the data log, or take a photo of this screen. There are no names on this tab.'),
    h('table', { class: 'tstats' }, h('tbody', null, ...rows.map(([a, b]) => h('tr', null, h('td', null, a), h('td', null, h('b', null, b)))), h('tr', null, h('td', null, 'Resting now, and the day of the next check'), h('td', { class: 'wrap rests' }, rests)))));
}

/** One skill: each step's counts, and the last wrong answers with the idea behind each one and where that idea comes from. */
function detail(r: Realm, s: SkillId, tally: Realm['tally']): HTMLElement {
  const rows = tally[s] ?? [], w = r.wins?.[s] ?? [0, 0, 0], from = placesOf(r, s);
  const steps = STEPS[s].steps.map(([can], i) => {
    const t = rows[i] ?? [0, 0, 0, 0, 0], n = t[0] + t[1] + t[2] + t[3];
    return h('li', null, h('b', null, `Step ${i + 1}: `), `${can} `, h('small', null, n ? `${problems(n)} · ${pct(t[0], n)} first try · ${pct(t[3], n)} missed` : 'no problems yet'));
  });
  const wrong = skillState(r, s).history.filter((a) => a.misconception).slice(-6).reverse().map((a) => {
    const m = MISCONCEPTIONS[a.misconception!];
    return h('li', null, `${dateOf(a.at)} · step ${a.rung}: `, h('b', null, m ? m.label : a.misconception!), m ? h('small', null, ` (${m.source.map((x) => SOURCE_NAME[x]).join(' + ')})`) : null);
  });
  return h('div', { class: 'tdetail' },
    h('div', null, h('h3', null, `${STEPS[s].name} `, h('small', null, SKILLS[s].standard)), h('ol', { class: 'tsteps' }, ...steps)),
    from.n ? h('p', { class: 'small' }, `📍 Where they came from${r.places!.day > 1 ? `, since day ${r.places!.day}` : ''}: ${from.words}.`) : null,
    w[0] + w[1] + w[2] ? h('p', { class: 'small' }, `🔁 After two misses: ${w[0]} won back, ${w[1]} missed again, ${w[2]} skipped.`) : null,
    h('div', null, h('h3', null, 'Recent wrong answers'), wrong.length ? h('ul', { class: 'twrong' }, ...wrong) : h('p', { class: 'small' }, 'None in the last 40 problems.')));
}

/**
 * Event problems, counted apart (M2n) [Sean 12/22]. Counts, not percents: a student meets about 12 events in
 * six game weeks, so each number is small. Choosing the operation has its own line, the way the class scores
 * setup and finish apart.
 */
function events(r: Realm): HTMLElement {
  const c = r.eventCounts, sum = (rows: (number[] | undefined)[], k: number) => rows.reduce((n, row) => n + (row?.[k] ?? 0), 0);
  const all = (row: number[] = []) => (row[0] ?? 0) + (row[1] ?? 0) + (row[2] ?? 0) + (row[3] ?? 0), of = (a: number, n: number) => (n ? `${a} of ${n}` : '—');
  const rows = c ? EVENTS.filter((e) => c.by[e.id]) : [], [tries, broke] = r.magic?.locks ?? [0, 0];
  // The one math gate (M3f): a rival's spell stays until its problem is solved.
  const [guesses, called] = kitOf(r).guesses ?? [0, 0], finds = owned(r).length, gear = finds ? `The ruler has found ${finds} of ${GEAR.length} artifacts.${guesses ? ` “Which one hits harder?”: ${plural(guesses, 'guess', 'guesses')}, ${called} right. It isn’t graded.` : ''}` : '';
  const [opens, lookDays] = r.looks ?? [0, 0, 0], looks = opens ? `Opened a number’s working ${plural(opens, 'time', 'times')}, on ${plural(lookDays, 'day', 'days')}.` : ''; // does anyone tap to see the math? (M3q)
  const locks = tries ? `Rivals’ spells: ${plural(tries, 'try', 'tries')} at breaking one, and ${broke} broke.` : '';
  if (!c || !rows.length) return h('div', { class: 'tevents none' }, h('p', null, `No events yet since day ${c?.day ?? r.day}, when this count began. An event comes at least once a week.`));
  const by = rows.map((e) => c.by[e.id]), done = by.reduce((n, row) => n + all(row), 0), firsts = sum(by, 0);
  const skills = SKILL_ORDER.filter((s) => c.skills[s]), other = skills.map((s) => elsewhere(r, s)), otherN = other.reduce((n, row) => n + all(row), 0);
  const [right, wrong, operation] = c.first, asked = right + wrong + operation;
  const st = r.stories, NEED: [string, string][] = [['mul', 'multiply'], ['add', 'add'], ['sub', 'subtract'], ['div', 'divide'], ['match', 'match three stories']], ASK: [('of' | 'total' | 'equal'), string][] = [['of', 'What is it a part of?'], ['total', 'Know the TOTAL?'], ['equal', 'Equal parts?']];
  const lead = `${sinceWords(r, c.day)}: ${firsts} of ${plural(done, 'event problem', 'event problems')} right on the first try.${otherN ? ` The same skills everywhere else: ${sum(other, 0)} of ${otherN}.` : ''}`;
  const setup = asked ? `First answers to story questions: ${right} right, ${operation} from a different operation, ${plural(wrong, 'other mistake', 'other mistakes')}.` : '';
  return h('div', { class: 'tevents' },
    h('div', { class: 'elead' }, h('div', null, h('p', null, h('b', null, lead)), setup ? h('p', null, h('b', null, '🧭 Choosing the operation. '), setup) : null, locks ? h('p', null, h('b', null, '🗝️ '), locks) : null, gear || looks ? h('p', null, gear ? h('b', null, '🎒 ') : null, gear, looks ? h('b', null, `${gear ? ' ' : ''}🧮 `) : null, looks) : null), speaker(() => `${lead} ${setup ? 'Choosing the operation.' : ''} ${setup} ${locks} ${gear} ${looks}`, 'Read this aloud')),
    h('div', { class: 'ecols' },
      h('div', { class: 'escroll' }, h('table', { class: 'tstats' },
        h('thead', null, h('tr', null, ...['Event', 'Problems', '1st try', '2nd try', '💡 Help', 'Missed', '🔁 Won back', '🕒 Not now', 'Never faced'].map((x) => h('th', null, x)))),
        h('tbody', null, ...rows.map((e) => { const row = c.by[e.id]; return h('tr', null, h('td', null, h('b', null, `${e.icon} ${e.title}`)),
          ...[all(row), row[0], row[1], row[2], row[3]].map((n) => h('td', null, String(n))), h('td', null, of(row[WON], row[WON] + row[LOST])), h('td', null, String(row[PUT_OFF])), h('td', null, String(row[UNFACED]))); })))),
      h('div', { class: 'escroll' }, h('table', { class: 'tstats' },
        h('thead', null, h('tr', null, h('th', null, 'Right on the first try'), h('th', null, 'In events'), h('th', null, 'Everywhere else'))),
        h('tbody', null, ...skills.map((s, i) => h('tr', null, h('td', null, h('b', null, STEPS[s].name)), h('td', null, of(c.skills[s]![0], all(c.skills[s]))), h('td', null, of(other[i][0], all(other[i])))))),
      ),
      // Fraction stories and little pieces, wherever they come up (M3k): the operation apart from the working out, and where the flowchart goes wrong.
      st ? h('table', { class: 'tstats storytable' },
        h('thead', null, h('tr', null, ...['Fraction stories: it needs to…', 'Right', 'Other operation', 'Other mistake'].map((x) => h('th', null, x)))),
        h('tbody', null, ...NEED.filter(([k]) => st.by[k]).map(([k, name]) => h('tr', null, h('td', null, h('b', null, name)), ...[st.by[k][0], st.by[k][2], st.by[k][1]].map((n) => h('td', null, String(n))))),
          ...ASK.filter(([k]) => st.asks[k]).map(([k, name]) => h('tr', null, h('td', null, `🧭 ${name}`), h('td', { colspan: '3' }, `${st.asks[k]![0]} of ${plural(st.asks[k]![0] + st.asks[k]![1], 'tap', 'taps')} right`))))) : null)),
    h('p', { class: 'note small' }, 'In events, the story asks the question, so first tries can run lower. These problems also count in the Numbers tab.'));
}

/**
 * What the wrong answers fit (M2m): a pattern is the same idea behind two or more wrong answers in a skill.
 * An answer can fit an idea by chance, so this says "fits," never what a student thinks. Typed answers that
 * fit nothing the game knows are listed word for word: a teacher may recognize them.
 */
function mistakes(r: Realm): HTMLElement {
  const ideas = Object.entries(r.ideas ?? {}).map(([key, [n, day]]) => { const [s, id] = key.split(':') as [SkillId, string]; return { s, id, n, day }; });
  const wrongs = (s: SkillId) => ideas.filter((x) => x.s === s).reduce((n, x) => n + x.n, 0);
  const total = ideas.reduce((n, x) => n + x.n, 0), known = ideas.filter((x) => x.id !== '?').reduce((n, x) => n + x.n, 0);
  const patterns = ideas.filter((x) => x.id !== '?' && x.n >= 2 && MISCONCEPTIONS[x.id]).sort((a, b) => b.n - a.n || b.day - a.day).slice(0, 6);
  const strange = [...(r.strange ?? [])].reverse().slice(0, 6);
  return h('div', { class: 'tmistakes' },
    h('div', null, h('h3', null, '🔍 Ideas that wrong answers fit'),
      h('p', { class: 'note small' }, total ? `${known} of ${plural(total, 'wrong answer', 'wrong answers')} ${known === 1 ? 'fits' : 'fit'} an idea the game knows. One can be chance; look for the ones that repeat.` : 'No wrong answers counted yet. Counting starts with this version of Verde.'),
      patterns.length ? h('ul', null, ...patterns.map((x) => { const m = MISCONCEPTIONS[x.id]; return h('li', null, h('b', null, `${STEPS[x.s].name}: `), `${m.label}. `, h('small', null, `${x.n} of ${plural(wrongs(x.s), 'wrong answer', 'wrong answers')}, last on day ${x.day} (${m.source.map((q) => SOURCE_NAME[q]).join(' + ')})`)); }))
        : total ? h('p', { class: 'small' }, 'No idea has come up twice yet.') : null),
    h('div', null, h('h3', null, '❓ Answers the game doesn’t recognize'),
      strange.length ? h('ul', null, ...strange.map((g) => h('li', null, ...rich(`${g.ask.replace(/ = \?$/, '')} `), '→ ', h('b', null, ...rich(g.said)), h('small', null, ` ${STEPS[g.s].name}, step ${g.r}, day ${g.day}`))))
        : h('p', { class: 'small' }, 'None yet.'),
      h('p', { class: 'note small' }, 'If you know the thinking behind one, it can be added to the game.')));
}

/**
 * "Where does it live?" (M2o): how far off the pins land, the first ten against the latest ten, in the class
 * number line probe's own measure (percent absolute error). The game's bar for "close" is a tenth of the line.
 */
function pinTab(r: Realm): HTMLElement {
  const c = r.pins, off = r.teacher.noPins ? ' It’s turned off for this student in Settings.' : '';
  // Guesses at an answer, and at how far along something is (M4c): by where the line lies, apart from the pins above.
  const WHERE = { scout: '🧭 Scouting', yard: '🔨 Building', shelf: '✨ Casting', lot: '📍 How far along?' } as const, land = (Object.keys(WHERE) as (keyof typeof WHERE)[]).filter((k) => c?.land?.[k]?.[0]);
  const guesses = !land.length ? null : h('div', { class: 'tguess' }, h('h3', null, 'Guesses before solving'),
    h('table', { class: 'tstats' }, h('thead', null, h('tr', null, ...['Where', 'Guesses', 'Average miss', 'Close', 'Bull’s-eyes'].map((x) => h('th', null, x)))),
      h('tbody', null, ...land.map((k) => { const [n, miss, close, bull] = c!.land![k]!; return h('tr', null, h('td', null, h('b', null, WHERE[k])), h('td', null, String(n)), h('td', null, `${averageMiss(miss, n)}%`), h('td', null, `${close} of ${n}`), h('td', null, String(bull))); }))),
    h('p', { class: 'note small' }, 'Kept apart from the pins, because these lines have more to go by: packs, slabs and the army stand on them.'));
  if (!c?.n && guesses) return h('div', { class: 'tpins' }, h('p', null, h('b', null, 'No pins yet from comparing, rounding or estimating.')), guesses);
  if (!c?.n) return h('div', { class: 'tpins none' }, h('p', null, `No pins yet. Comparing, rounding and estimating fractions start with “Where does it live?”: the student taps a number line, solves, and then sees the real spot.${off}`));
  const lead = `${sinceWords(r, c.day)}: ${plural(c.n, 'pin', 'pins')}, ${c.close} close (within a tenth of the line).`;
  const trend = c.n >= 20 ? `Average miss: ${averageOf(c.early)}% of the line on the first ten pins, ${averageOf(c.late)}% on the latest ten.` : `Average miss so far: ${averageMiss(Object.values(c.by).reduce((n, row) => n + row![1], 0), c.n)}% of the line. After 20 pins, the first ten and the latest ten show here.`;
  const skills = (['cmp', 'round', 'fest'] as SkillId[]).filter((s) => c.by[s]?.[0]);
  const at = (g: { lo: string; hi: string; at: number }) => { const lo = Q.dec(g.lo), hi = Q.dec(g.hi); return lo.add(hi.sub(lo).mul(Q.of(g.at, 100))).toDecimal(); };
  return h('div', { class: 'tpins' },
    h('div', { class: 'elead' }, h('div', null, h('p', null, h('b', null, `${lead} ${trend}`)), h('p', { class: 'note small' }, `Lower is better. This is the class number line probe’s measure, percent absolute error.${c.day > 2 ? ` These skills have started with a line since day ${c.day}, so read their earlier first tries apart.` : ''}${off}`)), speaker(() => `${lead} ${trend}`, 'Read this aloud')),
    h('div', { class: 'ecols' },
      h('div', null,
        h('table', { class: 'tstats' },
          h('thead', null, h('tr', null, ...['Skill', 'Pins', 'Average miss', 'Close'].map((x) => h('th', null, x)))),
          h('tbody', null, ...skills.map((s) => { const [n, sum, close] = c.by[s]!; return h('tr', null, h('td', null, h('b', null, STEPS[s].name)), h('td', null, String(n)), h('td', null, `${averageMiss(sum, n)}%`), h('td', null, `${close} of ${n}`)); }))),
        c.order[0] ? h('p', { class: 'small' }, h('b', null, 'Comparing: '), `${c.order[1]} of ${plural(c.order[0], 'pair', 'pairs')} pinned in the wrong order, or equal numbers pinned apart.`) : null,
        c.whole ? h('p', { class: 'small' }, h('b', null, 'Estimating: '), `${plural(c.whole, 'pin fits', 'pins fit')} using the whole 0-to-2 line as 1 (Illustrative Mathematics).`) : null,
        guesses),
      h('div', null, h('h3', null, 'Latest pins'),
        h('ul', { class: 'twrong' }, ...[...c.recent].reverse().map((g) => h('li', null, h('b', null, ...rich(g.t)), ` on ${g.lo} to ${g.hi}: pinned at ${at(g)}, off by ${averageMiss(g.miss, 1)}% `, h('small', null, `day ${g.day}`)))))));
}

/**
 * Story plans (M4d): what each story needed, against the operation the student picked first. The class's Operation-ID form scores the plan
 * apart from the answer, and so does this. A story-kind row with picks spread over all four columns is a kind to teach next.
 */
function planTab(r: Realm): HTMLElement {
  const s = plansOf(r), n = planCount(r), off = r.teacher.noPlans ? ' They’re turned off for this student in Settings.' : '', kinds = KIND_IDS.filter((k) => s.by[k]), all = kinds.reduce((t, k) => t + s.by[k]!.reduce((a, b) => a + b, 0), 0), good = kinds.reduce((t, k) => t + s.by[k]![OPS.indexOf(KINDS[k].op)], 0);
  if (!n) return h('div', { class: 'tpins none' }, h('p', null, `No story plans yet. Many stories start with one: the student picks the picture or the sentence that tells it, and puts the numbers in, before solving.${off}`));
  const [a, an] = picksRight(s.early), [b, bn] = picksRight(s.late), carts = s.carts.reduce((x, y) => x + y, 0), step = PLAN_STEPS[Math.min(s.skill.rung, PLAN_STEPS.length) - 1];
  const lead = `First picks: ${good} of ${all} chose the right operation.${all >= 20 ? ` ${a} of the first ${an}, and ${b} of the latest ${bn}.` : ' After 20, the first ten and the latest ten show here.'} Now on step ${s.skill.rung}: ${step.name}.`;
  return h('div', { class: 'tpins tplans' },
    h('div', { class: 'elead' }, h('div', null, h('p', null, h('b', null, lead)), h('p', { class: 'note small' }, `This is choosing the operation, apart from solving. It never touches a skill’s steps.${off}`)), speaker(() => lead, 'Read this aloud')),
    h('div', { class: 'ecols' },
      h('table', { class: 'tstats' }, h('thead', null, h('tr', null, h('th', null, 'The story needs'), ...OPS.map((o) => h('th', null, `Picked ${o}`)))),
        h('tbody', null, ...kinds.map((k) => h('tr', null, h('td', null, h('b', null, KINDS[k].name), ` (${KINDS[k].op})`), ...s.by[k]!.map((x, i) => h('td', { class: OPS[i] === KINDS[k].op ? 'planok' : x ? 'planoff' : '' }, x ? String(x) : '·')))))),
      h('div', null,
        h('table', { class: 'tstats' }, h('thead', null, h('tr', null, ...['Step', '1st try', '2nd try', 'Missed'].map((x) => h('th', null, x)))),
          h('tbody', null, ...PLAN_STEPS.map((x, i) => [x, s.tally[i], i] as const).filter(([, t]) => t?.some(Boolean)).map(([x, t, i]) => h('tr', null, h('td', null, h('b', null, `${i + 1}. ${x.name}`)), ...t.map((y) => h('td', null, String(y))))))),
        h('p', { class: 'small' }, h('b', null, 'Numbers in the right spots, first time: '), `${s.spots[0]} of ${s.spots[0] + s.spots[1]}.`),
        s.shown ? h('p', { class: 'small' }, h('b', null, 'Looked at the shapes first: '), `${plural(s.shown, 'time', 'times')}. Those aren’t counted as first picks.`) : null,
        s.read ? h('p', { class: 'small' }, h('b', null, 'Potion stories: '), `picked out only the parts that matter ${s.read[0]} of ${plural(s.read[0] + s.read[1], 'time', 'times')}.`) : null,
        h('p', { class: 'small' }, h('b', null, 'Golden: '), `${s.golden}. The plan and the answer, both right the first time.`),
        carts ? h('p', { class: 'small' }, h('b', null, 'Setting up Hank’s stall: '), `${s.carts[0]} of ${plural(carts, 'morning', 'mornings')} right the first time.`) : null)),
    h('p', { class: 'note small' }, `Join is ${OP_WORD['+'].toLowerCase()}. Take away and Compare are subtract. Groups, Part of and Area are multiply. Fit and Share are divide.`));
}

/** The goals set before any student played (M4c, goals.ts): what this student's numbers say about each, and the latest sittings. No name on it, like the Log. */
function goalTab(r: Realm): HTMLElement {
  const f = factsOf(r), sits = [...(r.sits?.list ?? [])].reverse().filter((s) => s[1] >= 60 || s[2]).slice(0, 6), day = (at: number) => new Date(at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const lead = `Set on ${GOALS_SET}, before anyone in class had played. Checked on ${GOALS_CHECK}. They ask whether Verde works. They’re never a grade.`;
  return h('div', { class: 'tpins tgoals' },
    h('div', { class: 'elead' }, h('p', null, h('b', null, lead)), speaker(() => [lead, ...GOALS.map((g) => `${g.name}. The goal: ${g.goal}. ${g.says(f)} ${MARKS[g.mark(f)]}.`)].join(' '), 'Read the goals aloud')),
    h('table', { class: 'tstats' },
      h('thead', null, h('tr', null, ...['', 'The goal', 'This student', ''].map((t) => h('th', null, t)))),
      h('tbody', null, ...GOALS.map((g) => { const m = g.mark(f); return h('tr', null, h('td', null, h('b', null, g.name)), h('td', { class: 'wrap' }, `${g.goal[0].toUpperCase()}${g.goal.slice(1)}. `, h('small', null, `Look closer if it’s ${g.look}.`.replace('it’s no closer', 'they’re no closer'))), h('td', { class: 'wrap' }, g.says(f)), h('td', null, g.id === 'paper' ? h('span', { class: 'gmark early' }, 'Check on paper') : h('span', { class: `gmark ${m}` }, `${{ met: '✓ ', look: '🔍 ', between: '', early: '' }[m]}${MARKS[m]}`))); }))),
    h('div', { class: 'gtwo' }, h('div', null, h('h3', null, 'Latest sittings: problems solved'), sits.length ? h('p', { class: 'sitrow' }, ...sits.map((s) => h('span', { class: s[1] >= ENOUGH.minutes * 60 ? '' : 'short' }, h('b', null, `${s[2] - s[4] + s[6]} of ${s[2]}`), ` · ${Math.max(1, Math.round(s[1] / 60))} min · ${day(s[0])}`)))
      : h('p', { class: 'small' }, 'None yet. They’re counted from version M4c on.')), timeRow(r)),
    h('p', { class: 'note small' }, `“Solved” counts a second try, help and a win-back. A sitting ends after half an hour with nothing done. The goal counts the ones of ${ENOUGH.minutes} minutes or more.`));
}

/** Where the last two weeks went (M5h): the arena's drums, the realm's own, and everything else, as one bar and in words. */
function timeRow(r: Realm): HTMLElement {
  const t = drumsOf(r), parts: [string, string, number][] = [['tm1', 'arena drums', t[2]], ['tm2', 'realm drums', t[3]], ['tm3', 'the rest', restOf(t)]];
  return h('div', { class: 'timerow' }, h('h3', null, `Where the time goes, last ${DRUM_LOOK.days} days`),
    t[0] && t[1] ? h('div', { class: 'timebar', 'aria-hidden': 'true' }, ...parts.filter((p) => p[2]).map(([c, , n]) => h('i', { class: c, style: `width:${(100 * n) / t[1]}%` }))) : null,
    t[0] && t[1] ? h('p', { class: 'small timewords' }, ...parts.map(([c, name, n]) => h('span', null, h('i', { class: c }), h('b', null, `${n} min`), ` ${name}`))) : h('p', { class: 'small' }, `No sittings of ${DRUM_LOOK.minutes} minutes or more in that time yet. They’re counted from version M5h on.`));
}

/**
 * The rhythm battles (M5, facts.ts): each fact from 0 × 0 to 10 × 10, and how the plays went. Practice, never a timed test: with the beat and at
 * the student's own pace are counted apart, and being off the beat says nothing about a fact.
 */
function factTab(r: Realm): HTMLElement {
  const l = r.facts, plays = l ? l.beat.reduce((a, b) => a + b, 0) + l.own.reduce((a, b) => a + b, 0) : 0;
  if (!l || !plays) return h('div', { class: 'tpins none' }, h('p', null, 'No facts played yet. From the second attack of a student’s first battle on, each attack plays one multiplication fact in rhythm: “3 times 9 is … 27.” A number that isn’t played waits, so nobody runs out of time. At first the whole fact is on the screen. After two clean plays the product is hidden, and the student picks it from three. Dividing waits until every fact from 0 × 0 to 10 × 10 has come back right away at least once. Then they turn around, a few at a time: 27, 3, 9. In Settings, Own pace takes the beat away for this student.'));
  const state = (k: string) => factState(l, k);
  const MARK = FACT_MARK, SAYS = { both: 'comes back right away, multiplied and divided', steady: 'comes back right away: the hidden product, three in a row (two, for a student getting nearly every one; one, with a 0 or a 1)', coming: 'product hidden now', echo: 'still played with the whole fact showing', new: 'not played yet' };
  const count = (s: ReturnType<typeof state>) => FACTS.filter((k) => state(k) === s).reduce((n, k) => n + squares(k), 0); // squares of the table: 3 × 9 and 9 × 3 are two
  const lead = `${count('both') + count('steady')} of the ${TABLE} facts, 0 × 0 to 10 × 10, come back right away, ${divides(l) ? `${count('both')} of them divided, too. ` : ''}${count('coming') + count('echo')} are in practice.${divides(l) ? '' : ` Dividing starts once every fact has come back at least once: ${factsGot(l)} have.`}`;
  const dRight = Object.values(l.by).reduce((n, f) => n + f[9], 0), dMissed = Object.values(l.by).reduce((n, f) => n + f[10], 0);
  const nums = Array.from({ length: TOP + 1 }, (_, k) => k), seen = (k: string) => seenFact(l, k), hard = FACTS.filter((k) => tricky(seen(k))).map((k) => [k, seen(k)] as const).sort(([, a], [, b]) => b.missed + b.dMissed - a.missed - a.dMissed), shown = hard.slice(0, 6); // starred the way the class dashboard stars them (M5a)
  const right = Object.values(l.by).reduce((n, f) => n + f[4], 0), missed = Object.values(l.by).reduce((n, f) => n + f[5], 0);
  return h('div', { class: 'tpins tfacts' },
    h('div', { class: 'elead' }, h('div', null, h('p', null, h('b', null, lead)), h('p', { class: 'note small' }, 'This is practice, not a timed test. It never touches a skill’s steps. A 3 × 9 is also a 9 × 3, so both squares fill in together.')), speaker(() => lead, 'Read this aloud')),
    h('div', { class: 'ecols' },
      h('div', null,
        h('table', { class: 'fgrid' }, h('thead', null, h('tr', null, h('th', null, '×'), ...nums.map((n) => h('th', null, String(n))))),
          h('tbody', null, ...nums.map((a) => h('tr', null, h('th', null, String(a)), ...nums.map((b) => { const s = state(keyOf(a, b)), star = !!tricky(seen(keyOf(a, b))); return h('td', { class: `fg-${s}${star ? ' fstar' : ''}`, title: `${a} × ${b} = ${a * b}: ${star ? 'tricky, ' : ''}${SAYS[s]}` }, h('span', null, String(a * b)), MARK[s] ? h('i', null, MARK[s]) : null, star ? h('i', { class: 'st' }, '★') : null); }))))),
        h('p', { class: 'small fkey' }, h('span', { class: 'fg-both' }, '✓÷ divided, too'), h('span', { class: 'fg-steady' }, '✓ right away'), h('span', { class: 'fg-coming' }, '◆ product hidden'), h('span', { class: 'fg-echo' }, '○ whole fact showing'))),
      h('div', null,
        h('table', { class: 'tstats' }, h('thead', null, h('tr', null, ...['How it was played', 'Right', 'Off the beat', 'Wrong drum', 'Let pass'].map((x) => h('th', null, x)))),
          h('tbody', null,
            h('tr', null, h('td', null, h('b', null, 'With the beat')), ...l.beat.map((n) => h('td', null, String(n)))),
            h('tr', null, h('td', null, h('b', null, 'At their own pace')), h('td', null, String(l.own[0])), h('td', null, '·'), h('td', null, String(l.own[1])), h('td', null, String(l.own[2]))),
            l.guard ? h('tr', null, h('td', null, h('b', null, 'Blocks')), ...l.guard.map((n) => h('td', null, String(n)))) : null, l.back ? h('tr', null, h('td', null, h('b', null, 'Ripostes')), ...[...l.back, '·'].map((n) => h('td', null, String(n)))) : null)),
        h('p', { class: 'small' }, h('b', null, 'Product hidden: '), right + missed ? `${right} of ${right + missed} right.` : 'none yet.', ' ', h('b', null, 'Dividing, answer hidden: '), dRight + dMissed ? `${dRight} of ${dRight + dMissed} right.` : 'none yet.', ...(l.power ? [' ', h('b', null, 'Power facts: '), `${l.power[0]} of ${l.power[0] + l.power[1]} right.`] : [])),
        l.beat[0] + l.beat[1] ? h('p', { class: 'small' }, h('b', null, `The drummer: level ${l.level + 1} of ${LEVELS.length}. `), `${LEVELS[l.level].rhythms.length === 1 ? 'Three slow beats, only the numbers' : `${['', '', 'Two', 'Three', 'Four'][LEVELS[l.level].rhythms.length]} rhythms, with × and = as beats of their own`}.`) : null,
        h('div', null, h('h3', null, '★ Tricky ones to review'), shown.length ? h('ul', { class: 'twrong' }, ...shown.map(([k, f]) => { const [a, b] = k.split('x').map(Number), how = tricky(f); return h('li', null, h('b', null, `${a} × ${b} = ${a * b}: `), how.includes('x') ? `missed ${f.missed} of ${f.right + f.missed}. ` : '', how.includes('d') ? `Divided, missed ${f.dMissed} of ${f.dRight + f.dMissed}. ` : '', h('small', null, reviewHelp(k, how))); })) : null,
          h('p', { class: 'small' }, shown.length ? `${hard.length > shown.length ? `And ${hard.length - shown.length} more. ` : ''}Missed twice or more with the answer hidden, at least 1 time in 3, and not back right away yet. The power facts in battles and the arena start with the one missed most.` : 'None right now. A star shows up when a hidden answer is missed twice or more, at least 1 time in 3.')),
        r.songs ? h('p', { class: 'small' }, h('b', null, 'Outside of battle: '), `${SONG_IDS.filter((x) => r.songs!.n[x]).map((x) => `${SONGS[x].icon} ${SONGS[x].name} ${r.songs!.n[x]}`).join(', ')}. ${r.songs.got[0]} of ${r.songs.got[1]} facts right. They’re in the counts above, except the ones a neighbor started.`) : null, // M5c
        roundsOf(r) ? h('p', { class: 'small' }, h('b', null, 'Practice arena: '), Object.entries(r.arena!.n).map(([g, n]) => `${ARENA[g as keyof typeof ARENA].name} ${n}`).join(', '), '. Its facts are in the counts above.') : null,
        h('p', { class: 'note small' }, '“Off the beat” means the right numbers in the right order, just not in time. That still counts as knowing the fact.', l.guard ? ' A block is on a clock and can be let go, so blocks have a row of their own, and so do the ripostes after them. Neither changes a fact’s mark.' : ''))));
}

/** Checking the advisors' work (M3a, insight.ts): both kinds of calls, what went wrong, and whether seeing a mistake helped with the student's own. */
function checkTab(r: Realm, ruler: RulerChoice): HTMLElement {
  const l = r.insight, off = r.teacher.noChecks ? ' It’s turned off for this student in Settings.' : '', n = l ? l.right[0] + l.right[1] + l.wrong[0] + l.wrong[1] : 0;
  if (!l || !n) return h('div', { class: 'tpins none' }, h('p', null, `No work checked yet. From day ${OPENINGS.insight.day}, every other day at most, an advisor shows finished work on a step this student has passed. The student says whether it’s right, fixes it if it isn’t, and picks what went wrong. It’s wrong about half the time.${off}`));
  const [trusted, doubted] = l.right, [caught, missed] = l.wrong, sees = trusted + doubted, wrongs = caught + missed, x = insightOf(r, ruler);
  // Both numbers, because calling everything wrong would catch every mistake.
  const lead = `Caught ${caught} of ${plural(wrongs, 'mistake', 'mistakes')}. Trusted ${trusted} of ${plural(sees, 'piece', 'pieces')} of right work.`;
  const latest = [...l.last], got = latest.filter((c) => c === 'c').length;
  const gate = sharpEnough(r) ? 'Advisors now also bring work from the step this student is on.' : `Work comes only from steps this student has passed. After ${GATE.caught} of the latest ${GATE.of} mistakes are caught, and right work is trusted more often than not, it also comes from the step they’re on${latest.length ? ` (now ${got} of ${latest.length})` : ''}.`;
  const rows = beforeAfter(r).filter((g) => MISCONCEPTIONS[g.idea]).slice(0, 5), skills = (Object.keys(SKILLS) as SkillId[]).filter((s) => l.skills[s]);
  const asked = (Object.keys(FAVORS) as (keyof typeof FAVORS)[]).filter((k) => l.spent[k]);
  return h('div', { class: 'tpins' },
    h('div', { class: 'elead' }, h('div', null, h('p', null, h('b', null, lead)), h('p', { class: 'note small' }, `Read both numbers together: guessing gets about half of each. ${gate}${off}`)), speaker(() => `${lead} ${gate}`, 'Read this aloud')),
    h('div', { class: 'ecols' },
      h('div', null, h('h3', null, 'The same mistake in the student’s own answers'),
        rows.length ? h('table', { class: 'tstats' },
          h('thead', null, h('tr', null, ...['Mistake', 'Before', 'Since'].map((t) => h('th', null, t)))),
          h('tbody', null, ...rows.map((g) => h('tr', null, h('td', { class: 'wrap' }, h('b', null, `${STEPS[g.skill].name}: `), `${MISCONCEPTIONS[g.idea].label} `, h('small', null, `seen day ${g.day}`)), h('td', null, `${g.before[0]} in ${g.before[1]}`), h('td', null, `${g.since[0]} in ${g.since[1]}`))))) : h('p', { class: 'small' }, 'No wrong work yet.'),
        h('p', { class: 'note small' }, 'How often the student’s own answers fit it, out of the problems done in that skill, before an advisor first made it and since. If “since” isn’t lower after about 20 problems, this isn’t helping.')),
      h('div', null, h('h3', null, 'How the checks went'),
        h('ul', { class: 'twrong' },
          caught ? h('li', null, `Put right: ${l.fixed[0]} on the first try or with 💡, ${l.fixed[1]} on the second, ${l.fixed[2]} missed.`) : null,
          l.why[0] + l.why[1] ? h('li', null, `Said what went wrong: ${l.why[0]} of ${l.why[0] + l.why[1]}.`) : null,
          ...skills.map((s) => { const [a, b] = l.skills[s]!; return h('li', null, h('b', null, `${STEPS[s].name}: `), `${a} of ${plural(a + b, 'call', 'calls')} right`); }),
          h('li', null, `Insight: ${x.total} earned, ${plural(x.favors, 'favor', 'favors')} asked${asked.length ? ` (${asked.map((k) => `${FAVORS[k].icon} ${l.spent[k]}`).join(', ')})` : ''}.`)))));
}

/** 2027-01-19 → 1/19. */
const monthDay = (d: string): string => d.split('-').slice(1).map(Number).join('/');

/** The teacher tapped the other choice for whose math this is, and hasn't said yes yet. */
let askMath = false;
/**
 * Whose math this realm holds (M3t) [Sean 12/27]. It follows the student from realm to realm; when somebody else plays one, a
 * teacher gives that realm math of its own here, behind the teacher code, so nobody starts over to get easier problems.
 */
function mathRow(ctx: GrowthCtx, r: Realm): HTMLElement {
  const shares = !!r.math?.id && r.math.id === ctx.mathId(), ask = askMath, again = () => teacherScreen(ctx, 'settings');
  askMath = false;
  const pill = (on: boolean, words: string) => h('button', { type: 'button', class: `pill ${on ? 'on' : ''}`, 'aria-pressed': String(on), on: { click: () => { if (!on) { askMath = true; again(); } } } }, words);
  const row = h('div', { class: 'tsetting whosemath' }, h('span', null, '🌱 Math steps follow the student to every realm they plant'), h('div', { class: 'titles' }, pill(shares, 'On'), pill(!shares, 'Off')));
  if (!ask) return row;
  const line = shares ? 'Does someone else play this realm? Its math starts over at step 1. This student’s own steps stay safe for their other realms.' : 'This realm’s own math steps will be replaced by the student’s newest ones.';
  const yes = async () => {
    const now = Date.now();
    if (shares) ctx.commit(onItsOwn(ctx.realm(), newRealm(ctx.ruler, ctx.realm().seed), now));
    else { const rec = await ctx.player(); if (rec) ctx.commit(sharing(ctx.realm(), rec)); }
    again();
  };
  return h('div', { class: 'askmath' }, row, h('p', { class: 'small', role: 'status' }, line),
    h('div', { class: 'titles' }, h('button', { type: 'button', class: 'quiet small', on: { click: again } }, 'Keep it as it is'), h('button', { type: 'button', class: 'danger small', on: { click: () => void yes() } }, shares ? 'Start this realm at step 1' : 'Use the student’s steps')));
}

function settings(ctx: GrowthCtx, r: Realm): HTMLElement {
  const t = r.teacher, effective = packsOf(r), asking = askMath, whose = mathRow(ctx, r);
  const set = (next: Partial<TeacherSettings>) => { ctx.commit({ ...ctx.realm(), teacher: { ...ctx.realm().teacher, ...next } }); teacherScreen(ctx, 'settings'); };
  const toggle = (on: boolean, label: string, flip: () => void) => h('div', { class: 'tsetting' }, h('span', null, label),
    h('div', { class: 'titles' },
      h('button', { type: 'button', class: `pill ${on ? 'on' : ''}`, 'aria-pressed': String(on), on: { click: () => { if (!on) flip(); } } }, 'On'),
      h('button', { type: 'button', class: `pill ${!on ? 'on' : ''}`, 'aria-pressed': String(!on), on: { click: () => { if (on) flip(); } } }, 'Off')));
  const packRow = (p: (typeof PACKS)[number]) => {
    const on = effective.includes(p.id), changed = on !== packsBy().includes(p.id);
    const flip = () => {
      const open = t.open.filter((x) => x !== p.id), closed = t.closed.filter((x) => x !== p.id);
      if (on) { if (packsBy().includes(p.id)) closed.push(p.id); } else if (!packsBy().includes(p.id)) open.push(p.id);
      set({ open, closed });
    };
    const opens = packOpens(p.id), soon = !on && opens && opens > today() ? ` (opens on its own ${monthDay(opens)})` : '';
    return toggle(on, `${p.name}${soon}${changed ? ' (changed for this student)' : ''}`, flip);
  };
  const year = schoolYear(today()), unit = unitOn(today()), packUnits = [...new Set(PACKS.map((p) => p.unit))];
  const whole = (n: number, on: boolean) => () => { const ids = PACKS.filter((p) => p.unit === n).map((p) => p.id), by = packsBy(); set({ open: [...t.open.filter((x) => !ids.includes(x)), ...(on ? ids.filter((x) => !by.includes(x)) : [])], closed: [...t.closed.filter((x) => !ids.includes(x)), ...(on ? [] : ids.filter((x) => by.includes(x)))] }); };
  const group = (n: number) => h('div', { class: 'packunit' }, h('div', { class: 'packhead' }, h('b', null, `Unit ${n}`), h('span', null, h('button', { type: 'button', class: 'quiet small', on: { click: whole(n, true) } }, 'Open all'), h('button', { type: 'button', class: 'quiet small', on: { click: whole(n, false) } }, 'Close all'))), ...PACKS.filter((p) => p.unit === n).map(packRow));
  return h('div', { class: 'tsettings' },
    h('div', null, h('h3', null, 'Skill packs for this student'),
      h('p', { class: 'small calline' }, `📅 ${year.name}: ${unit.from <= today() && today() <= unit.to ? 'now in' : 'last was'} Unit ${unit.n} (${monthDay(unit.from)} to ${monthDay(unit.to)}). ${year.guess ? 'These dates are last year’s, moved to this one. Send Claude the new pacing guide to set them.' : 'Lessons open on their own on these dates.'}`),
      ...packUnits.map(group)),
    h('div', null, h('h3', null, 'Supports'),
      asking ? whose : null, // a question comes to the top, where it can be seen
      toggle(t.calculator, '🧮 Calculator on math cards', () => set({ calculator: !t.calculator })),
      toggle(t.autoRead, '🔊 Read each problem aloud when it opens', () => set({ autoRead: !t.autoRead })),
      h('div', { class: 'tsetting pacing' }, h('span', null, '🥁 Facts in battle'),
        h('div', { class: 'titles' }, ...([[undefined, 'The beat'], ['own', 'Own pace']] as const).map(([v, words]) => h('button', { type: 'button', class: `pill ${t.pace === v ? 'on' : ''}`, 'aria-pressed': String(t.pace === v), on: { click: () => set({ pace: v }) } }, words)))),
      toggle(!t.noPlans, '🧩 Story plans: “Which board tells this story?” before solving, and setting up Hank’s stall', () => set({ noPlans: !t.noPlans })),
      toggle(!t.noPins, '📍 Number lines before solving: “Where does it live?” and “About where will it land?”', () => set({ noPins: !t.noPins })),
      toggle(!t.noChecks, '👁️ Advisors’ work to check, in place of some problems', () => set({ noChecks: !t.noChecks })),
      toggle(!t.noRest, '😴 A skill rests after steady work on its top step, and comes back for checks', () => set({ noRest: !t.noRest })),
      toggle(!r.guide?.all, `🌱 New things open a little at a time (troops on day ${OPENINGS.troops.day}, magic on day ${OPENINGS.lore.day})`, () => {
        const g = ctx.realm().guide ?? { seen: {} };
        ctx.commit({ ...ctx.realm(), guide: g.all ? { ...g, all: undefined } : { ...g, all: true } });
        teacherScreen(ctx, 'settings');
      }),
      asking ? null : whose,
      h('p', { class: 'small' }, 'Changes start with the next problem, and follow this student’s math to every realm that shares it. Opening things a little at a time is for this realm only.'),
      h('details', { class: 'small openrec' }, h('summary', null, h('b', null, '🌱 The day each new thing was first used')), openRecord(r).map((f) => `${f.icon} ${f.name}: ${f.used ? `${f.by ? 'by ' : ''}day ${f.used}` : f.open ? 'not yet' : `opens on day ${f.opens}`}`).join(' · '))));
}

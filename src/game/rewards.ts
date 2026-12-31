/**
 * Verde · step rewards, collected on "Look What I Can Do" [Sean 12/18; student beta testers asked for them].
 *
 * Each step a student passes earns a small gift they pick: about a quarter of a day's income. A
 * skill's top star also earns a keepsake: a flower statue for that skill in the town, and a title
 * for the ruler. Nothing gives lasting power, so a faster climber's realm isn't stronger for it
 * (design doc §2.7, "same realm, different numbers"). Students collect them on the growth screen,
 * which brings them back to look at their steps.
 *
 * Pure rules with no screen code, so tests reach them directly.
 */
import { Q } from '../math/rational';
import type { SkillId } from '../math/problem';
import { SKILLS } from '../math/skills';
import { STEPS, type PlantId } from './steps';
import { stepsPassed } from './mathmove';
import { foodOf, goldOf, type Realm } from './realm';

export type GiftKind = 'gold' | 'wood' | 'food';
export interface Gift { icon: string; amount: string; word: string }
export const GIFTS: Record<GiftKind, Gift> = {
  gold: { icon: '🪙', amount: '0.25', word: 'gold' },
  wood: { icon: '🪵', amount: '1', word: 'wood' },
  food: { icon: '🍞', amount: '2', word: 'food' },
};

/** A skill's keepsake: a flower statue in town (in the skill's color, steps.ts) and a title for the ruler. */
export const KEEPSAKES: Record<PlantId, { name: string; title: string }> = {
  pv: { name: 'Place Value Statue', title: 'the Place Keeper' },
  p10: { name: 'Tenfold Statue', title: 'the Tenfold' },
  read: { name: 'Reader’s Statue', title: 'the Number Reader' },
  cmp: { name: 'Balance Statue', title: 'the Sharp-Eyed' },
  round: { name: 'Rounding Statue', title: 'the Steady Rounder' },
  addsub: { name: 'Adder’s Statue', title: 'the Even-Handed' },
  mulw: { name: 'Builder’s Statue', title: 'the Area Builder' },
  divd: { name: 'Sharing Statue', title: 'the Fair Sharer' },
  fadd: { name: 'Fraction Statue', title: 'the Fraction Friend' },
  fest: { name: 'Benchmark Statue', title: 'the Wise Estimator' },
  share: { name: 'Fair Share Statue', title: 'the Fair-Minded' },
  fmul: { name: 'Golden Slice Statue', title: 'the Part-Finder' },
  farea: { name: 'Mosaic Statue', title: 'the Tile Builder' },
  scale: { name: 'Stretching Statue', title: 'the Shape-Shifter' },
  fword: { name: 'Storybook Statue', title: 'the Story Solver' },
  udiv: { name: 'Honeycomb Statue', title: 'the Piece Counter' },
  facts: { name: 'Drummer’s Statue', title: 'the Beat Keeper' },
};

const PLANTS: PlantId[] = [...(Object.keys(SKILLS) as SkillId[]), 'facts'];
/** Steps passed on any plant: a skill's, or the math facts' (facts.ts). */
export const passedOn = (realm: Realm, s: PlantId): number => (s === 'facts' ? (realm.facts?.steps.length ?? 0) : stepsPassed(realm, s));

/** Gifts waiting for a skill: steps passed, less the gifts already collected. */
export function giftsWaiting(realm: Realm, s: PlantId): number {
  return Math.max(0, passedOn(realm, s) - (realm.gifts?.[s] ?? 0));
}

/** True when every step of a skill is passed and its keepsake hasn't been collected yet. */
export function keepsakeWaiting(realm: Realm, s: PlantId): boolean {
  return passedOn(realm, s) >= STEPS[s].steps.length && !(realm.keepsakes ?? []).includes(s);
}

/** Everything waiting on the growth screen, for the badge on 🌱. */
export function rewardsWaiting(realm: Realm): number {
  return PLANTS.reduce((n, s) => n + giftsWaiting(realm, s) + (keepsakeWaiting(realm, s) ? 1 : 0), 0);
}

/** The step a waiting gift is for (1-based): gifts are collected in order. */
export function nextGiftStep(realm: Realm, s: PlantId): number | null {
  return giftsWaiting(realm, s) ? (realm.gifts?.[s] ?? 0) + 1 : null;
}

/** Collect one waiting gift of a skill, as the student picked it. */
export function collectGift(realm: Realm, s: PlantId, kind: GiftKind): Realm {
  if (!giftsWaiting(realm, s)) throw new Error('No gift is waiting for that skill.');
  const g = GIFTS[kind], gifts = { ...realm.gifts, [s]: (realm.gifts?.[s] ?? 0) + 1 };
  if (kind === 'gold') return { ...realm, gifts, gold: goldOf(realm).add(Q.dec(g.amount)).toJSON() };
  if (kind === 'wood') return { ...realm, gifts, wood: realm.wood + Number(g.amount) };
  return { ...realm, gifts, food: foodOf(realm).add(Q.dec(g.amount)).toJSON() };
}

/** Collect a skill's keepsake. The first one also becomes the ruler's title. */
export function collectKeepsake(realm: Realm, s: PlantId): Realm {
  if (!keepsakeWaiting(realm, s)) throw new Error('No keepsake is waiting for that skill.');
  const keepsakes = [...(realm.keepsakes ?? []), s];
  return { ...realm, keepsakes, title: realm.title ?? s };
}

/** Wear one of the titles the ruler has earned, or none. */
export function setTitle(realm: Realm, s: PlantId | null): Realm {
  if (s !== null && !(realm.keepsakes ?? []).includes(s)) throw new Error('That title isn’t earned yet.');
  return { ...realm, title: s };
}

/** "Queen Marigold the Sharp-Eyed", or just "Queen Marigold". */
export function rulerWithTitle(title: string, name: string, s: PlantId | null | undefined): string {
  return s ? `${title} ${name} ${KEEPSAKES[s].title}` : `${title} ${name}`;
}

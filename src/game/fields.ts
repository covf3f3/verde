/**
 * Verde · which painted battlefield a fight is on [Sean 12/21: one for each kind of land, and one for
 * each kind of lair]. No screen code (fightview.ts draws the field; the paintings are art/battle).
 */
import type { UnitId } from './army';

export type Field = 'meadow' | 'forest' | 'hills' | 'beach' | 'mountain' | 'quarry' | 'pond' | 'ring' | 'camp';
export const FIELDS: Field[] = ['meadow', 'forest', 'hills', 'beach', 'mountain', 'quarry', 'pond', 'ring', 'camp'];
const LAND_FIELD: Record<string, Field> = { grass: 'meadow', sand: 'beach', forest: 'forest', hills: 'hills', mountain: 'mountain' };
const LAIR_FIELD: Partial<Record<UnitId, Field>> = { golem: 'quarry', newt: 'pond', mushroom: 'ring', goblin: 'camp' };

/** Where a lair's monsters live: the battlefield there, and its picture on the map (art/things). */
export const lairHome = (unit: UnitId): Field | undefined => LAIR_FIELD[unit];

/** Fields with pale ground: the hex lines and the lit hexes are drawn dark on these. */
export const PALE = new Set<Field>(['beach', 'quarry', 'mountain', 'camp']);

/** A lair's monsters fight at home; a wandering band fights on the land it stands on, and raiders on the town's land when they reach its gate. */
export const fieldFor = (m: { kind: 'lair' | 'wanderer' | 'raider'; unit: UnitId }, land: string): Field => (m.kind === 'lair' ? LAIR_FIELD[m.unit] : undefined) ?? LAND_FIELD[land] ?? 'meadow';

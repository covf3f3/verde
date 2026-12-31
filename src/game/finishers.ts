/**
 * Verde · every unit's finishing move, and which facts are power facts (M5a). Rules only; how one looks is ultimate.ts.
 */
import { UNITS, type UnitId } from './army';

export type Style = 'beam' | 'barrage' | 'crash';
interface Move { name: string; style: Style; hue?: [string, string] }
export const GOLD: [string, string] = ['#ffd75a', '#ff8a1e'], GREEN: [string, string] = ['#b4ff7a', '#1fc48a'];
const ROSE: [string, string] = ['#ff9ae0', '#8a4cff'], FIRE: [string, string] = ['#ffc05a', '#ff4a1e'], ICE: [string, string] = ['#c8f4ff', '#4a8cff'];
/** Every unit's move. A new unit needs one (a test checks). */
export const MOVES: Record<Exclude<UnitId, 'starsteel' | 'hickory' | 'oakheart'>, Move> = {
  drone: { name: 'A Thousand Tiny Stings', style: 'barrage' }, beetle: { name: 'Meteor Beetle Boom', style: 'crash' }, conjurer: { name: 'Polka Dot Kaboom', style: 'beam', hue: ['#ff9a8a', '#ff2e4a'] }, hornet: { name: 'Hypersonic Honey Comet', style: 'crash' },
  squirrel: { name: 'Acorn Avalanche', style: 'beam', hue: ['#ffcf7a', '#c8701e'] }, badger: { name: 'Super Grumpy Thunder Stomp', style: 'crash' }, incantor: { name: 'Carrot Beam of Destiny', style: 'beam', hue: ['#ffc46a', '#ff6a1e'] }, marauder: { name: 'Midnight Snack Tornado', style: 'barrage', hue: ROSE },
  wolf: { name: 'Howl of a Hundred Thistles', style: 'barrage', hue: ROSE }, fairy: { name: 'Glitter Catastrophe', style: 'beam', hue: ROSE }, newt: { name: 'Swamp Splash Supreme', style: 'crash', hue: GREEN }, golem: { name: 'Rock and Roll', style: 'crash', hue: ICE }, mushroom: { name: 'Extremely Grumpy Spores', style: 'beam', hue: ['#ffb0a0', '#d8402e'] },
  iron: { name: 'Heavy Metal Finale', style: 'crash', hue: ICE }, hydra: { name: 'Every Head at Once', style: 'beam', hue: GREEN }, wyrm: { name: 'The Really Big Breath', style: 'beam', hue: FIRE }, bandit: { name: 'Way Too Many Arrows', style: 'barrage', hue: ICE }, goblin: { name: 'Sneaky Sneaky Boom Boom', style: 'barrage', hue: FIRE },
  dragonling: { name: 'Baby’s First Fireball', style: 'beam', hue: FIRE }, pixie: { name: 'The Giggle Blast', style: 'beam', hue: ROSE }, 'spirit-bear': { name: 'Bear Hug From Space', style: 'crash', hue: ICE }, treant: { name: 'Timber', style: 'crash', hue: GREEN },
};
export const moveOf = (unit: UnitId): Move => (MOVES as Record<string, Move>)[unit] ?? { name: 'The Grand Finale', style: 'beam' };
/** The two colors of a unit's power, light and deep: its move's own, or its people's. */
export const hueOf = (unit: UnitId): [string, string] => moveOf(unit).hue ?? (UNITS[unit].people === 'bramble' ? GREEN : GOLD);
/** Is the next fact in a battle a power fact? Every fourth in a row on the beat, or every fourth right at a pace a teacher set. */
export const powerNext = (log: { run: number; own: [number, number, number] | number[] }, own: boolean): boolean => (own ? log.own[0] : log.run) % 4 === 3;

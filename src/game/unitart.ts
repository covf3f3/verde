/**
 * Verde · pictures of troops (M1q) [Sean 12/19: "Drone Fighter for Hive - flies and uses a spear -
 * and Squirrel Shooters for Bramble - basic ranged unit that shoots acorns with a slingshot"].
 * Coded SVG for now, in a 100 × 100 box; painted art from Sean can replace it later (design doc
 * §6, art tools). Units without a drawing yet show their emoji.
 */
import type { UnitId } from './army';
import { UNITS } from './army';

const DRONE = `
  <ellipse cx="34" cy="30" rx="17" ry="11" fill="#d9f2ff" stroke="#7fb8d8" stroke-width="2" opacity=".92" transform="rotate(-25 34 30)"/>
  <ellipse cx="62" cy="28" rx="17" ry="11" fill="#d9f2ff" stroke="#7fb8d8" stroke-width="2" opacity=".92" transform="rotate(25 62 28)"/>
  <line x1="80" y1="8" x2="38" y2="96" stroke="#7a5230" stroke-width="4" stroke-linecap="round"/>
  <path d="M80 8 L76 22 L86 20 Z" fill="#c9d2dc" stroke="#6b7480" stroke-width="1.5"/>
  <ellipse cx="48" cy="64" rx="19" ry="24" fill="#f2c24e" stroke="#3a2a12" stroke-width="2.5"/>
  <path d="M30 57 Q48 52 66 57 L67 64 Q48 59 29 64 Z" fill="#3a2a12"/>
  <path d="M32 72 Q48 67 64 72 L62 79 Q48 75 34 79 Z" fill="#3a2a12"/>
  <path d="M44 87 L48 97 L52 87 Z" fill="#3a2a12"/>
  <circle cx="48" cy="34" r="14" fill="#3a2a12"/>
  <path d="M35 31 Q48 14 61 31 Z" fill="#c9d2dc" stroke="#6b7480" stroke-width="1.5"/>
  <path d="M48 18 Q54 8 62 9" stroke="#e8505b" stroke-width="4" fill="none" stroke-linecap="round"/>
  <circle cx="43" cy="37" r="4.5" fill="#fff"/><circle cx="54" cy="37" r="4.5" fill="#fff"/>
  <circle cx="44" cy="38" r="2" fill="#1a120a"/><circle cx="55" cy="38" r="2" fill="#1a120a"/>
  <path d="M44 44 Q48.5 47 53 44" stroke="#f2c24e" stroke-width="1.8" fill="none" stroke-linecap="round"/>
  <path d="M64 58 Q70 54 72 50" stroke="#3a2a12" stroke-width="4" fill="none" stroke-linecap="round"/>`;

const SQUIRREL = `
  <path d="M60 88 C92 86 96 52 82 34 C72 20 54 24 62 38 C70 50 80 56 70 72 C66 78 60 82 60 88 Z" fill="#b8743a" stroke="#6b3e1a" stroke-width="2.5"/>
  <path d="M70 46 C80 54 80 66 72 74" stroke="#d99a5c" stroke-width="5" fill="none" stroke-linecap="round"/>
  <ellipse cx="44" cy="68" rx="17" ry="21" fill="#c4824a" stroke="#6b3e1a" stroke-width="2.5"/>
  <ellipse cx="42" cy="72" rx="9" ry="13" fill="#f0d2a8"/>
  <path d="M30 26 L32 14 L39 23 Z" fill="#c4824a" stroke="#6b3e1a" stroke-width="2"/>
  <path d="M50 22 L56 12 L58 24 Z" fill="#c4824a" stroke="#6b3e1a" stroke-width="2"/>
  <circle cx="43" cy="36" r="15" fill="#c4824a" stroke="#6b3e1a" stroke-width="2.5"/>
  <path d="M36 22 Q44 14 54 20 Q47 25 36 22 Z" fill="#5fb35f" stroke="#2f6b37" stroke-width="1.5"/>
  <circle cx="37" cy="35" r="3.2" fill="#1a120a"/><circle cx="49" cy="35" r="3.2" fill="#1a120a"/>
  <circle cx="38" cy="34" r="1" fill="#fff"/><circle cx="50" cy="34" r="1" fill="#fff"/>
  <ellipse cx="43" cy="42" rx="3" ry="2.2" fill="#4a2a12"/>
  <path d="M8 40 L14 56 M20 40 L14 56 M14 56 L14 70" stroke="#7a5230" stroke-width="4" fill="none" stroke-linecap="round"/>
  <path d="M8 40 Q16 50 26 48 Q18 46 20 40" stroke="#e8505b" stroke-width="2" fill="none"/>
  <ellipse cx="25" cy="47.5" rx="4" ry="4.6" fill="#a8723a" stroke="#5a3418" stroke-width="1.2"/>
  <path d="M21 45 Q25 41 29 45 Z" fill="#6b4a2a"/>
  <path d="M30 58 Q22 54 16 58" stroke="#6b3e1a" stroke-width="4" fill="none" stroke-linecap="round"/>
  <path d="M33 54 Q28 48 26 49" stroke="#6b3e1a" stroke-width="4" fill="none" stroke-linecap="round"/>
  <ellipse cx="54" cy="84" rx="6" ry="4" fill="#8a5a2a" stroke="#5a3418" stroke-width="1.2"/>`;

const DRAWN: Partial<Record<UnitId, string>> = { drone: DRONE, squirrel: SQUIRREL };

/** A unit's picture as SVG markup, `size` pixels square; units without a drawing get their emoji. */
export function unitSvg(id: UnitId, size: number): string {
  const art = DRAWN[id];
  if (art) return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true">${art}</svg>`;
  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true"><text x="50" y="70" font-size="64" text-anchor="middle">${UNITS[id].icon}</text></svg>`;
}

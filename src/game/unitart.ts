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

/** The Hive's rhinoceros beetle (M2y): honey-gold plates over a dark shell, and a big horn out in front. */
const BEETLE = `
  <g stroke="#2a1a10" stroke-width="5" stroke-linecap="round" fill="none"><path d="M28 74 L16 82 L14 94"/><path d="M42 78 L36 87 L38 95"/><path d="M58 78 L62 87 L58 95"/><path d="M70 72 L80 82 L80 94"/></g>
  <path d="M10 66 Q8 30 42 26 Q66 24 70 48 L70 76 Q40 86 14 78 Z" fill="#5b3a86" stroke="#2a1a3e" stroke-width="2.8" stroke-linejoin="round"/>
  <path d="M14 58 Q16 34 42 31 Q58 30 64 42 L64 56 Q40 64 14 58 Z" fill="#f0b93a" stroke="#7a4d0c" stroke-width="2.2" stroke-linejoin="round"/>
  <path d="M39 31 Q36 46 40 61 M22 40 Q22 50 24 60 M54 32 Q54 46 56 59" stroke="#7a4d0c" stroke-width="2" fill="none"/>
  <path d="M20 40 Q28 34 38 34" stroke="#fff2b8" stroke-width="3.4" fill="none" stroke-linecap="round" opacity=".85"/>
  <circle cx="30" cy="49" r="2.6" fill="#7a4d0c"/><circle cx="48" cy="48" r="2.6" fill="#7a4d0c"/>
  <path d="M62 46 Q64 34 77 36 Q90 40 88 56 Q86 70 72 70 Q62 68 62 58 Z" fill="#6d489c" stroke="#2a1a3e" stroke-width="2.6"/>
  <path d="M63 44 Q70 31 82 37 L84 43 Q72 42 64 50 Z" fill="#f0b93a" stroke="#7a4d0c" stroke-width="2" stroke-linejoin="round"/>
  <path d="M80 42 Q92 38 91 20 Q90 11 84 8 Q100 14 98 32 Q96 48 86 52 Z" fill="#fff1d0" stroke="#8a6a3a" stroke-width="2.2" stroke-linejoin="round"/>
  <ellipse cx="77" cy="53" rx="4.8" ry="5.4" fill="#fff"/><circle cx="78.6" cy="53.6" r="2.5" fill="#1a120a"/>
  <path d="M71 45 L82 48" stroke="#2a1a3e" stroke-width="2.6" stroke-linecap="round"/>
  <path d="M76 63 Q81 65 85 61" stroke="#2a1a3e" stroke-width="2" fill="none" stroke-linecap="round"/>`;

/** The Bramble's badger (M2y): a striped face, a leaf-green coat, an oak club, and a big round shield with an acorn on it. */
const BADGER = `
  <path d="M84 34 L93 12" stroke="#6b4426" stroke-width="6" stroke-linecap="round"/><path d="M88 22 Q84 8 92 4 Q101 4 99 16 Q97 25 88 22 Z" fill="#9a6a3a" stroke="#4e3018" stroke-width="2"/><circle cx="93" cy="10" r="1.8" fill="#4e3018"/><circle cx="95" cy="16" r="1.6" fill="#4e3018"/>
  <path d="M22 90 Q14 84 16 72 Q24 72 30 82 Z" fill="#8d9096" stroke="#3b3d42" stroke-width="2.2"/>
  <path d="M28 58 Q48 46 70 58 L74 88 Q50 96 26 88 Z" fill="#4f8a4a" stroke="#24482a" stroke-width="2.6" stroke-linejoin="round"/>
  <path d="M27 76 Q50 82 73 76 L74 82 Q50 88 26 82 Z" fill="#6b4426" stroke="#3a2412" stroke-width="1.6"/><rect x="46" y="77" width="9" height="8" rx="1.5" fill="#f2c24e" stroke="#7a4d0c" stroke-width="1.4"/>
  <ellipse cx="38" cy="92" rx="9" ry="4.6" fill="#3b3d42"/><ellipse cx="62" cy="92" rx="9" ry="4.6" fill="#3b3d42"/>
  <path d="M68 60 Q80 56 84 40" stroke="#6d7077" stroke-width="9" fill="none" stroke-linecap="round"/><circle cx="84" cy="37" r="5.4" fill="#3b3d42"/>
  <circle cx="33" cy="18" r="6.4" fill="#3b3d42"/><circle cx="33" cy="18" r="3" fill="#f3efe6"/><circle cx="67" cy="18" r="6.4" fill="#3b3d42"/><circle cx="67" cy="18" r="3" fill="#f3efe6"/>
  <path d="M28 32 Q28 12 50 12 Q72 12 72 32 Q72 46 60 54 Q50 60 40 54 Q28 46 28 32 Z" fill="#f7f4ec" stroke="#2c2d31" stroke-width="2.4"/>
  <path d="M32 21 Q38 13 43 14 Q46 32 42 50 Q30 44 29 32 Q29 25 32 21 Z" fill="#2c2d31"/><path d="M68 21 Q62 13 57 14 Q54 32 58 50 Q70 44 71 32 Q71 25 68 21 Z" fill="#2c2d31"/>
  <circle cx="39" cy="33" r="3.6" fill="#fff"/><circle cx="61" cy="33" r="3.6" fill="#fff"/><circle cx="40" cy="33.6" r="1.9" fill="#1a120a"/><circle cx="60" cy="33.6" r="1.9" fill="#1a120a"/>
  <path d="M34 26 L43 29 M66 26 L57 29" stroke="#f7f4ec" stroke-width="2.4" stroke-linecap="round"/>
  <ellipse cx="50" cy="45" rx="4.6" ry="3.4" fill="#2c2d31"/><path d="M45 51 Q50 54 55 51" stroke="#2c2d31" stroke-width="2" fill="none" stroke-linecap="round"/>
  <circle cx="24" cy="66" r="19" fill="#a8743c" stroke="#4e3018" stroke-width="3"/><circle cx="24" cy="66" r="14" fill="#c48f52" stroke="#7a5230" stroke-width="1.6"/>
  <path d="M17 63 Q24 55 31 63 Z" fill="#6b4426" stroke="#3a2412" stroke-width="1.4"/><path d="M18 64 Q18 74 24 77 Q30 74 30 64 Z" fill="#f2c24e" stroke="#7a4d0c" stroke-width="1.4"/><path d="M24 58 L25 54" stroke="#3a2412" stroke-width="2" stroke-linecap="round"/>`;

const DRAWN: Partial<Record<UnitId, string>> = { drone: DRONE, squirrel: SQUIRREL, beetle: BEETLE, badger: BADGER };

/** A unit's picture as SVG markup, `size` pixels square; units without a drawing get their emoji. */
export function unitSvg(id: UnitId, size: number): string {
  const art = DRAWN[id];
  if (art) return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true">${art}</svg>`;
  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true"><text x="50" y="70" font-size="64" text-anchor="middle">${UNITS[id].icon}</text></svg>`;
}

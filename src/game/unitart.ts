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

/* The third and fourth units, and the monsters from farther out (M3r) [Sean 12/27], until his paintings come. */
const CONJURER = `
  <path d="M82 96 L74 30" stroke="#6b4426" stroke-width="5" stroke-linecap="round"/><circle cx="73" cy="24" r="8" fill="#ffd84f" stroke="#a8641c" stroke-width="2.4"/><path d="M73 10 V4 M86 18 L91 14 M60 18 L55 14 M87 30 L93 32" stroke="#ffe9a8" stroke-width="3" stroke-linecap="round"/>
  <path d="M20 90 Q14 52 44 48 Q72 52 68 90 Z" fill="#d6303f" stroke="#5a1018" stroke-width="2.8"/><path d="M44 48 V90" stroke="#5a1018" stroke-width="2.4"/>
  <circle cx="30" cy="64" r="5.4" fill="#2a1418"/><circle cx="57" cy="62" r="5.4" fill="#2a1418"/><circle cx="33" cy="80" r="4.8" fill="#2a1418"/><circle cx="56" cy="79" r="4.8" fill="#2a1418"/>
  <path d="M66 66 Q74 62 77 54" stroke="#2a1418" stroke-width="5" fill="none" stroke-linecap="round"/>
  <circle cx="44" cy="38" r="15" fill="#33222a" stroke="#160c10" stroke-width="2.4"/><circle cx="38" cy="38" r="5" fill="#fff"/><circle cx="51" cy="38" r="5" fill="#fff"/><circle cx="39.4" cy="38.6" r="2.3" fill="#160c10"/><circle cx="52" cy="38.6" r="2.3" fill="#160c10"/><path d="M39 47 Q45 50 51 46" stroke="#ffb0b8" stroke-width="2" fill="none" stroke-linecap="round"/>
  <path d="M24 28 Q44 20 64 28 L58 24 Q54 6 36 0 Q40 10 32 24 Z" fill="#5a3aa8" stroke="#2a1a5a" stroke-width="2.4" stroke-linejoin="round"/><path d="M41 12 l1.6 3.4 3.8.4 -2.8 2.6 .8 3.7 -3.4 -1.9 -3.3 1.9 .8 -3.7 -2.8 -2.6 3.8 -.4z" fill="#ffd84f"/>`;
const INCANTOR = `
  <path d="M80 96 Q72 60 82 26" stroke="#6b4426" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M82 26 Q70 18 76 8 Q88 6 90 18 Q88 26 82 26 Z" fill="#7fd35a" stroke="#2f6b37" stroke-width="2.2"/><path d="M80 44 Q92 40 95 48 Q88 54 80 48 Z" fill="#9be07a" stroke="#2f6b37" stroke-width="1.8"/>
  <path d="M22 94 Q22 58 44 54 Q66 58 68 94 Z" fill="#3f7a4a" stroke="#1e4028" stroke-width="2.6"/><path d="M44 56 L38 94 H52 Z" fill="#d9c79a"/><path d="M26 76 Q44 84 65 76" stroke="#8a5a2b" stroke-width="3.6" fill="none"/>
  <path d="M34 26 Q24 -2 34 0 Q44 4 42 26 Z" fill="#d8cfc2" stroke="#6f6458" stroke-width="2.2"/><path d="M36 22 Q31 6 35 6 Q40 8 40 22 Z" fill="#f2b8b8"/><path d="M50 26 Q56 -2 64 4 Q70 12 58 28 Z" fill="#d8cfc2" stroke="#6f6458" stroke-width="2.2"/><path d="M53 23 Q58 8 62 10 Q63 15 56 25 Z" fill="#f2b8b8"/>
  <circle cx="45" cy="38" r="16" fill="#e6ded2" stroke="#6f6458" stroke-width="2.4"/><path d="M29 32 Q45 22 61 32" stroke="#5a9a3a" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="37" cy="28" r="3" fill="#ff9ac0"/><circle cx="52" cy="28" r="3" fill="#ffd84f"/>
  <circle cx="39" cy="39" r="3" fill="#1a120a"/><circle cx="52" cy="39" r="3" fill="#1a120a"/><path d="M43 45 L48 45 L45.5 48 Z" fill="#d67a7a"/><path d="M45.5 48 Q42 52 39 50 M45.5 48 Q49 52 52 50" stroke="#6f6458" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M64 70 Q74 68 77 60" stroke="#e6ded2" stroke-width="6" fill="none" stroke-linecap="round"/>`;
const HORNET = `
  <ellipse cx="34" cy="26" rx="26" ry="9" fill="#e8f6ff" stroke="#7fa8c8" stroke-width="2" opacity=".92" transform="rotate(24 34 26)"/><ellipse cx="38" cy="18" rx="24" ry="8" fill="#f4fbff" stroke="#7fa8c8" stroke-width="2" opacity=".85" transform="rotate(40 38 18)"/>
  <path d="M50 44 Q22 44 10 66 Q4 80 12 92 Q22 84 34 78 Q50 72 56 58 Z" fill="#ff9a1f" stroke="#3a1a08" stroke-width="2.8" stroke-linejoin="round"/><path d="M42 46 Q34 58 40 74 M28 51 Q20 62 26 81 M16 61 Q11 72 15 87" stroke="#3a1a08" stroke-width="6" fill="none"/>
  <path d="M12 92 L4 99 L17 90 Z" fill="#3a1a08"/><circle cx="60" cy="50" r="14" fill="#5a2a10" stroke="#2a1206" stroke-width="2.6"/>
  <path d="M64 28 Q82 24 88 40 Q90 54 76 56 Q62 54 62 42 Z" fill="#ffb52e" stroke="#3a1a08" stroke-width="2.6"/><path d="M64 32 Q76 22 88 36 L84 38 Q74 32 66 38 Z" fill="#8c98a8" stroke="#3a4250" stroke-width="2"/>
  <path d="M74 38 L88 45 Q80 52 74 46 Z" fill="#3a1206"/><circle cx="81" cy="44" r="2.2" fill="#ff5a3a"/><path d="M74 26 Q80 14 90 14 M80 26 Q88 18 97 22" stroke="#3a1a08" stroke-width="2.6" fill="none" stroke-linecap="round"/>
  <path d="M62 62 L98 74" stroke="#6b4426" stroke-width="4" stroke-linecap="round"/><path d="M90 68 L100 75 L89 76 Z" fill="#d9e0e8" stroke="#5a6674" stroke-width="1.6"/><path d="M54 62 L50 76 M64 63 L66 76" stroke="#3a1a08" stroke-width="4" stroke-linecap="round"/>`;
const MARAUDER = `
  <path d="M14 62 Q4 54 6 42" stroke="#b98a55" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M12 62 Q14 52 34 52 L62 52 Q74 52 74 64 L70 76 Q40 80 16 74 Z" fill="#c99a62" stroke="#5a3a1a" stroke-width="2.6"/>
  <path d="M20 72 L14 94 M30 74 L32 95 M60 74 L56 95 M68 70 L76 92" stroke="#b98a55" stroke-width="7" stroke-linecap="round"/>
  <path d="M66 54 Q66 36 82 36 Q90 38 91 46 L99 52 Q98 60 88 60 Q80 66 70 64 Z" fill="#d9ab74" stroke="#5a3a1a" stroke-width="2.6"/><path d="M72 38 Q64 40 66 56 Q72 54 74 44 Z" fill="#8a5a2b" stroke="#5a3a1a" stroke-width="1.8"/><circle cx="84" cy="46" r="2.4" fill="#1a120a"/><circle cx="97" cy="52" r="2.8" fill="#1a120a"/>
  <path d="M30 54 L56 54 L58 60 L28 60 Z" fill="#a83238" stroke="#5a1018" stroke-width="2"/><path d="M32 54 Q30 32 44 30 Q56 32 54 54 Z" fill="#5f7398" stroke="#26324a" stroke-width="2.6"/>
  <path d="M34 8 L32 0 L41 5 Z M52 6 L60 0 L58 11 Z" fill="#8d9096" stroke="#3b3d42" stroke-width="2"/><circle cx="46" cy="18" r="13" fill="#b4b8bf" stroke="#3b3d42" stroke-width="2.4"/><path d="M33 16 Q46 10 59 16 Q58 24 50 22 Q46 19 42 22 Q35 24 33 16 Z" fill="#2c2d31"/><circle cx="41" cy="18" r="2.4" fill="#fff"/><circle cx="52" cy="18" r="2.4" fill="#fff"/><ellipse cx="47" cy="25" rx="2.6" ry="2" fill="#1a120a"/>
  <path d="M20 50 L98 24" stroke="#e8e2d0" stroke-width="5" stroke-linecap="round"/><path d="M92 20 L100 23 L93 29 Z" fill="#d9e0e8" stroke="#5a6674" stroke-width="1.4"/><path d="M52 44 L60 37" stroke="#8d9096" stroke-width="7" stroke-linecap="round"/><path d="M34 46 L22 38 L24 52 Z" fill="#a83238" stroke="#5a1018" stroke-width="1.8"/>`;
const IRON = `
  <path d="M28 88 L30 68 H44 V92 H28 Z M56 68 H70 L72 88 V92 H56 Z" fill="#6a7686" stroke="#28303c" stroke-width="2.6"/><path d="M22 34 Q50 22 78 34 L74 70 Q50 78 26 70 Z" fill="#8c99aa" stroke="#28303c" stroke-width="3"/>
  <path d="M34 42 H66 V60 H34 Z" fill="#5a6674" stroke="#28303c" stroke-width="2"/><circle cx="50" cy="51" r="6.4" fill="#ff9a3a" stroke="#a8441c" stroke-width="2"/>
  <path d="M20 36 Q8 42 8 60 L10 78 Q18 84 24 76 L24 58 Z M80 36 Q92 42 92 60 L90 78 Q82 84 76 76 L76 58 Z" fill="#7a8798" stroke="#28303c" stroke-width="2.8"/>
  <path d="M36 10 H64 L66 28 Q50 34 34 28 Z" fill="#9aa7b8" stroke="#28303c" stroke-width="2.8"/><path d="M39 17 H47 V22 H39 Z M53 17 H61 V22 H53 Z" fill="#ffb84a" stroke="#28303c" stroke-width="1.6"/><path d="M42 27 H58" stroke="#28303c" stroke-width="2.4"/>
  <g fill="#c9d3de" stroke="#28303c" stroke-width="1.4"><circle cx="28" cy="40" r="2.6"/><circle cx="72" cy="40" r="2.6"/><circle cx="30" cy="66" r="2.6"/><circle cx="70" cy="66" r="2.6"/><circle cx="15" cy="60" r="2.4"/><circle cx="85" cy="60" r="2.4"/></g><path d="M50 10 V3" stroke="#28303c" stroke-width="3"/><circle cx="50" cy="3" r="3" fill="#e8505b"/>`;
const HYDRA = `
  <path d="M10 92 Q6 70 30 66 Q60 60 84 74 Q96 82 92 92 Z" fill="#2f8a6a" stroke="#123c30" stroke-width="2.8"/><path d="M24 88 Q50 74 80 88" stroke="#a8e0a0" stroke-width="6" fill="none"/>
  <path d="M26 74 Q8 56 18 34" stroke="#2f8a6a" stroke-width="12" fill="none" stroke-linecap="round"/><path d="M50 70 Q42 46 52 24" stroke="#379a76" stroke-width="13" fill="none" stroke-linecap="round"/><path d="M70 74 Q90 58 80 38" stroke="#2f8a6a" stroke-width="12" fill="none" stroke-linecap="round"/>
  <g stroke="#123c30" stroke-width="2.4"><path d="M8 32 Q10 20 22 22 Q34 26 34 34 Q24 42 14 40 Z" fill="#3aa57e"/><path d="M40 20 Q42 6 56 8 Q70 12 70 21 Q58 31 46 29 Z" fill="#45b48b"/><path d="M68 36 Q70 24 82 26 Q96 30 95 38 Q84 46 74 44 Z" fill="#3aa57e"/></g>
  <g fill="#fff"><circle cx="20" cy="29" r="3.6"/><circle cx="54" cy="16" r="4.2"/><circle cx="82" cy="33" r="3.6"/></g><g fill="#1a120a"><circle cx="21" cy="29.6" r="1.7"/><circle cx="55.4" cy="16.6" r="2"/><circle cx="83" cy="33.6" r="1.7"/></g>
  <path d="M24 37 L33 35 M58 26 L69 22 M84 42 L94 39" stroke="#123c30" stroke-width="2" stroke-linecap="round"/><path d="M12 22 L8 13 L18 20 M45 9 L43 0 L52 7 M73 27 L70 18 L79 24" fill="#ffcf5a" stroke="#7a4d0c" stroke-width="1.6"/>`;
const WYRM = `
  <path d="M6 88 Q2 70 20 66 Q36 66 38 78 Q40 88 54 84 Q66 78 60 60" stroke="#8a2416" stroke-width="17" fill="none" stroke-linecap="round"/><path d="M6 88 Q2 70 20 66 Q36 66 38 78 Q40 88 54 84 Q66 78 60 60" stroke="#c8402a" stroke-width="12" fill="none" stroke-linecap="round"/><path d="M10 84 Q10 73 20 72 Q30 73 32 81 Q38 94 55 90" stroke="#ffb45a" stroke-width="4" fill="none" stroke-linecap="round"/>
  <path d="M12 62 L16 53 L22 61 M30 64 L37 57 L39 68 M46 74 L50 66 L56 72" fill="#ffcf5a" stroke="#7a3a0c" stroke-width="1.8"/><path d="M42 90 L38 98 M54 90 L58 98" stroke="#8a2416" stroke-width="5" stroke-linecap="round"/>
  <path d="M46 58 Q40 32 62 28 Q78 28 82 38 L96 42 Q96 52 84 54 Q74 62 62 62 Z" fill="#d84a30" stroke="#5a140a" stroke-width="2.8" stroke-linejoin="round"/><path d="M52 32 Q44 18 34 16 Q42 26 46 38 Z M64 28 Q62 12 54 6 Q56 18 56 30 Z" fill="#ffe0a8" stroke="#7a3a0c" stroke-width="2"/>
  <circle cx="69" cy="40" r="5" fill="#ffe45c"/><path d="M69.6 36 V44" stroke="#1a120a" stroke-width="2.6"/><path d="M60 33 L74 36" stroke="#5a140a" stroke-width="2.8" stroke-linecap="round"/><circle cx="92" cy="44" r="1.6" fill="#5a140a"/><path d="M76 54 L90 50" stroke="#5a140a" stroke-width="2"/>
  <path d="M88 56 Q98 60 100 72 Q92 70 90 78 Q84 70 78 72 Q84 64 80 58 Z" fill="#ffb02e" stroke="#e0431a" stroke-width="2"/>`;
const BANDIT = `
  <path d="M30 90 Q12 88 8 70" stroke="#9a6a3a" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M11 74 L6 62" stroke="#2c1a10" stroke-width="8" stroke-linecap="round"/>
  <path d="M28 92 Q24 58 40 52 Q58 52 60 92 Z" fill="#4a4f45" stroke="#20241c" stroke-width="2.6"/><path d="M40 56 Q46 74 44 92" stroke="#f0e2c4" stroke-width="7" fill="none"/><path d="M27 78 H60" stroke="#6b4426" stroke-width="4"/>
  <path d="M34 20 Q30 12 36 11 Q42 13 41 19 Z M56 18 Q60 10 64 13 Q65 19 60 24 Z" fill="#9a6a3a" stroke="#4e3018" stroke-width="2"/><path d="M30 34 Q30 16 48 16 Q66 18 67 34 L74 40 Q70 48 58 48 Q34 50 30 34 Z" fill="#b37a45" stroke="#4e3018" stroke-width="2.4"/><path d="M58 48 Q70 48 74 40 L66 38 Q56 42 48 48 Z" fill="#f5ead2"/>
  <path d="M30 28 Q48 22 67 30 L66 38 Q48 32 31 36 Z" fill="#20241c"/><path d="M31 30 L20 24 L22 36 L31 34 Z" fill="#20241c"/><circle cx="49" cy="31" r="3" fill="#fff"/><circle cx="60" cy="33" r="2.8" fill="#fff"/><circle cx="50" cy="31.4" r="1.5" fill="#1a120a"/><circle cx="61" cy="33.2" r="1.5" fill="#1a120a"/><circle cx="74" cy="40" r="2.6" fill="#2c1a10"/>
  <path d="M84 30 Q102 58 84 88" stroke="#7a5230" stroke-width="4.6" fill="none" stroke-linecap="round"/><path d="M84 30 L70 60 L84 88" stroke="#efe6d2" stroke-width="1.8" fill="none"/><path d="M66 60 H99" stroke="#8a5a2b" stroke-width="3"/><path d="M94 55 L100 60 L94 65 Z" fill="#d9e0e8" stroke="#5a6674" stroke-width="1.2"/><path d="M56 64 Q64 58 70 60 M58 58 Q74 50 90 60" stroke="#b37a45" stroke-width="5.4" fill="none" stroke-linecap="round"/>`;

const DRAWN: Partial<Record<UnitId, string>> = { drone: DRONE, squirrel: SQUIRREL, beetle: BEETLE, badger: BADGER, conjurer: CONJURER, incantor: INCANTOR, hornet: HORNET, marauder: MARAUDER, iron: IRON, hydra: HYDRA, wyrm: WYRM, bandit: BANDIT };

/** A unit's picture as SVG markup, `size` pixels square; units without a drawing get their emoji. */
export function unitSvg(id: UnitId, size: number): string {
  const art = DRAWN[id];
  if (art) return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true">${art}</svg>`;
  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true"><text x="50" y="70" font-size="64" text-anchor="middle">${UNITS[id].icon}</text></svg>`;
}

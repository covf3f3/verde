/**
 * Verde · the pop-up storybook (M5) [Sean 12/30, 11:29 PM: "My vision for the cutscene is to be like this folding storybook type thing where more
 * and more layers open up to create the whole scene that fits the concept of the spell - sort of like an elaborate Magic: the Gathering card art
 * that builds itself element by element starting from the background"].
 *
 * A spell over the whole world opens the book. Its scene stands up out of the pages one paper layer at a time, the sky first and the flowers in
 * front last, and then the piece the spell is about (`star`) rises into the middle of it. The layers stand at real distances (CSS 3D), so when the
 * book turns a little from side to side, the near ones slide past the far ones.
 *
 * - Sean paints each scene as layers that share one frame (`play/popup/<scene>-<1..5>.webp`, made by tools/art/process_popup.py). They load late,
 *   like the events' pictures, pinned to POPUP_REF. Until a scene's come, or with no connection, the layers here are cut out of code.
 * - It runs by the clock (CSS), and only transforms and opacity move, so a Chromebook has nothing to paint again. A tap stands everything up at
 *   once. With less motion it's standing from the start.
 */
import { cdnUrl, hosts } from './cdn';
import { h, svg } from './dom';
import { lessMotion } from './mapview';
import { folded } from './sfx';

export type SceneId = 'summer' | 'moon' | 'aurora' | 'mist' | 'nectar' | 'toll' | 'winter';
/** The commit that holds play/popup/. New pictures: commit them first, then point this at that commit and list the scene in POPPED. */
export const POPUP_REF = '';
/** The scenes whose five layers are painted, and whether the book itself is (popup-cover, popup-open). */
export const POPPED: SceneId[] = [], BOOK_PAINTED = false;

/** What each scene shows, for a screen reader; which layer is its star, counted from the back; and how the star comes in. */
export const SCENES: Record<SceneId, { says: string; star: number; by: 'rise' | 'bloom' }> = {
  summer: { says: 'A pop-up book opens on golden fields around a little town, and a giant sunflower sun rises behind the hills.', star: 1, by: 'rise' },
  moon: { says: 'A pop-up book opens on dark hills and lit towns, and a huge moon rises. A silver road pours out of it and winds from town to town.', star: 1, by: 'rise' },
  aurora: { says: 'A pop-up book opens on a snowy night and a walled town on a hill, and a ring of northern lights comes down around the town.', star: 3, by: 'bloom' },
  mist: { says: 'A pop-up book opens on a quiet evening road, and a giant king made of mist rises and wraps his arms around the hills.', star: 1, by: 'rise' },
  nectar: { says: 'A pop-up book opens on hills full of flowers, and a great golden crown of honeycomb appears in the sky.', star: 1, by: 'bloom' },
  toll: { says: 'A pop-up book opens on a moonlit road with little striped gates, and a giant velvet bag rises to collect a coin from everyone.', star: 1, by: 'rise' },
  winter: { says: 'A pop-up book opens on snowy hills and a big pot of soup, and a mountain of ice rises behind them.', star: 1, by: 'rise' },
};

/* ---------------------------------------------------------------- the layers in code: paper shapes, five to a scene, back to front */

type Ink = string;
const seq = (n: number) => Array.from({ length: n }, (_, k) => k);
const hill = (y: number, bump: number, c: Ink, k = 0) => `<path d="M-20 ${y + bump * 0.4}Q${170 + k * 60} ${y - bump} ${360 + k * 40} ${y}T${720 + k * 30} ${y - bump * 0.2}T1050 ${y - bump * 0.5}V600H-20Z" fill="${c}"/>`;
const house = (x: number, y: number, s: number, wall: Ink, roof: Ink, lit: Ink) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-24 0V-30H24V0Z" fill="${wall}"/><path d="M-32 -26L0 -62L32 -26Z" fill="${roof}"/><path d="M10 -58v-14h9v22Z" fill="${roof}"/><rect x="-6" y="-17" width="12" height="17" rx="5" fill="${roof}"/><rect x="-19" y="-24" width="10" height="10" rx="2" fill="${lit}"/><rect x="10" y="-24" width="10" height="10" rx="2" fill="${lit}"/></g>`;
const TOWN = [[352, 392, 0.95], [420, 384, 1.1], [494, 378, 1.35], [574, 384, 1.1], [640, 390, 0.95]] as const;
const town = (wall: Ink, roof: Ink, lit: Ink, dx = 0, dy = 0) => TOWN.map(([x, y, s], k) => house(x + dx, y + dy, s, wall, k % 2 ? roof : shade(roof), lit)).join('');
const shade = (c: Ink) => `color-mix(in srgb, ${c} 82%, #2a1206)`;
const bloom = (x: number, y: number, r: number, c: Ink, eye: Ink, n = 6) => `<g transform="translate(${x} ${y})">${seq(n).map((k) => `<ellipse rx="${r * 0.42}" ry="${r}" cy="${-r * 0.78}" fill="${c}" transform="rotate(${(360 / n) * k})"/>`).join('')}<circle r="${r * 0.5}" fill="${eye}"/></g>`;
const leaf = (x: number, y: number, len: number, turn: number, c: Ink) => `<path transform="translate(${x} ${y}) rotate(${turn})" d="M0 0Q${len * 0.28} ${-len * 0.5} 0 ${-len}Q${-len * 0.28} ${-len * 0.5} 0 0Z" fill="${c}"/>`;
const pine = (x: number, y: number, s: number, c: Ink) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-5" y="-14" width="10" height="16" fill="${shade('#6b4a2a')}"/>${seq(3).map((k) => `<path d="M${-44 + k * 9} ${-10 - k * 30}L0 ${-62 - k * 30}L${44 - k * 9} ${-10 - k * 30}Z" fill="${k % 2 ? c : shade(c)}"/>`).join('')}</g>`;
const cloud = (x: number, y: number, s: number, c: Ink, o = 1) => `<g transform="translate(${x} ${y}) scale(${s})" fill="${c}" opacity="${o}"><ellipse cx="0" cy="0" rx="74" ry="20"/><circle cx="-26" cy="-14" r="24"/><circle cx="14" cy="-22" r="31"/><circle cx="46" cy="-8" r="19"/></g>`;
const stars = (c: Ink) => seq(44).map((k) => `<circle cx="${14 + ((k * 233) % 996)}" cy="${12 + ((k * 97) % 330)}" r="${k % 5 ? 1.7 : 3.2}" fill="${c}"/>`).join('');
const sky = (id: string, top: Ink, low: Ink, more = '') => `<defs><linearGradient id="pop-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${low}"/></linearGradient></defs><rect width="1024" height="576" fill="url(#pop-${id})"/>${more}`;
/** The two sides and the bottom, in front of everything: leaves and flowers that leave the middle open. */
function curtains(green: Ink, petals: Ink[], eye: Ink, tall = 1): string {
  const side = (flip: 1 | -1) => { const X = (x: number) => (flip === 1 ? x : 1024 - x); return [
    ...[[10, 220, -8], [52, 250, 14], [96, 170, 26], [140, 130, 34], [24, 170, 30]].map(([x, len, turn], k) => leaf(X(x), 590, len * 1.25 * tall, turn * flip, k % 2 ? green : shade(green))),
    `<path d="M${X(40)} 590Q${X(20)} 420 ${X(58)} ${330 - 40 * (tall - 1)}" stroke="${shade(green)}" stroke-width="9" fill="none"/><path d="M${X(108)} 590Q${X(130)} 480 ${X(118)} 430" stroke="${shade(green)}" stroke-width="8" fill="none"/>`,
    bloom(X(58), 326 - 40 * (tall - 1), 44, petals[0], eye, 9), bloom(X(118), 428, 33, petals[1 % petals.length], eye, 7)].join(''); };
  return `${side(1)}${side(-1)}<path d="M-10 560Q120 534 250 556T520 560T790 556T1034 548V600H-10Z" fill="${green}"/>${seq(17).map((k) => bloom(168 + k * 43, 556 + ((k * 37) % 14) - (k < 2 || k > 14 ? 8 : 0), 11 + (k % 3) * 3, petals[k % petals.length], eye, 5)).join('')}`;
}
const cap = (x: number, y: number, s: number) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-44 0h88l-10 56q-34 16-68 0Z" fill="#4a5266"/><ellipse rx="48" ry="12" fill="#5f6980"/><ellipse rx="40" ry="8" fill="#f0a04a"/></g>`;
const smile = '<path d="M-26 -8q8 -9 16 0M10 -8q8 -9 16 0" stroke="#7a4a10" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M-18 14q18 18 36 0" stroke="#7a4a10" stroke-width="5" fill="none" stroke-linecap="round"/>';
const DRAWN: Record<SceneId, () => string[]> = {
  summer: () => [
    sky('day', '#7ec8f0', '#ffd98a', `${cloud(180, 120, 1.2, '#fff6e0')}${cloud(840, 96, 1, '#fff6e0')}${cloud(520, 60, 0.7, '#fff6e0', 0.8)}`),
    `<g transform="translate(512 250)">${seq(18).map((k) => `<path d="M0 0L-30 -560L30 -560Z" fill="#fff0b0" opacity=".5" transform="rotate(${k * 20})"/>`).join('')}${seq(16).map((k) => `<ellipse rx="34" ry="92" cy="-142" fill="${k % 2 ? '#ffc53a' : '#ffae1f'}" transform="rotate(${k * 22.5})"/>`).join('')}<circle r="104" fill="#ffd968"/><circle r="104" fill="none" stroke="#f0a01e" stroke-width="7"/><g transform="scale(1.9)">${smile}</g></g>`,
    `${hill(388, 60, '#e2b43e')}${hill(430, 44, '#8dbb52', 1)}${town('#fff0c8', '#e08a2e', '#8a5a1e')}${hill(476, 30, '#cf9a34', 2)}${seq(9).map((k) => `<path d="M${90 + k * 104} ${470 + (k % 3) * 8}q26 -14 52 0" stroke="#a87420" stroke-width="5" fill="none"/>`).join('')}`,
    `${hill(520, 18, '#5aa04c')}<g transform="translate(330 512)"><path d="M-70 0L-54 -78Q0 -124 54 -78L70 0Z" fill="#f2cf62"/><path d="M-60 -30q60 24 120 0" stroke="#c9952a" stroke-width="6" fill="none"/><circle cx="-38" cy="8" r="20" fill="#7a4a22"/><circle cx="38" cy="8" r="20" fill="#7a4a22"/></g>${[[600, 526, 1.1], [690, 534, 0.8], [768, 526, 1]].map(([x, y, s]) => `<g transform="translate(${x} ${y}) scale(${s})"><ellipse rx="44" ry="33" fill="#ef8a2c"/><ellipse rx="22" ry="33" fill="#ffa448"/><path d="M-4 -30q0 -16 12 -20" stroke="#4d7a34" stroke-width="8" fill="none"/></g>`).join('')}`,
    curtains('#4f8f3e', ['#ffc53a', '#ff9d5c', '#fff3d0'], '#7a4a1e', 1.2),
  ],
  moon: () => [
    sky('night', '#120f35', '#3a3580', `${stars('#fff6d8')}${cloud(230, 230, 1.1, '#8f8fd0', 0.45)}${cloud(800, 270, 0.9, '#8f8fd0', 0.35)}`),
    `<circle cx="512" cy="196" r="190" fill="#e8e0ff" opacity=".22"/><circle cx="512" cy="196" r="140" fill="#fbf6ff"/><circle cx="466" cy="150" r="24" fill="#ddd4f4"/><circle cx="558" cy="232" r="32" fill="#ddd4f4"/><circle cx="548" cy="124" r="14" fill="#ddd4f4"/><path d="M470 320Q640 360 560 420T420 520L600 560Q760 470 690 400T540 316Z" fill="#f1ecff"/>`,
    `${hill(400, 50, '#2b2a66')}${hill(446, 36, '#1f2356', 1)}<path d="M-10 470C180 420 300 470 512 440S850 430 1034 470" stroke="#e8e0ff" stroke-width="13" fill="none"/>${[[120, 432, 1], [330, 436, 1.1], [512, 430, 1.35], [700, 428, 1.1], [900, 436, 1]].map(([x, y, s]) => house(x, y, s, '#3d3b80', '#191a45', '#ffd57a')).join('')}`,
    `${hill(526, 14, '#181b45')}<g transform="translate(512 530)"><path d="M-74 0V-96Q-74 -170 0 -170T74 -96V0H46V-92Q46 -138 0 -138T-46 -92V0Z" fill="#8f8bb8"/><path d="M-46 0V-92Q-46 -138 0 -138T46 -92V0Z" fill="#f4f0ff" opacity=".85"/>${[[-72, -70], [-62, -130], [-20, -164], [40, -152], [72, -92], [72, -30]].map(([x, y]) => bloom(x, y, 14, '#ffffff', '#ffe9a8', 5)).join('')}</g>`,
    curtains('#26405c', ['#ffffff', '#d9ccff'], '#ffe9a8', 1.1),
  ],
  aurora: () => [
    sky('cold', '#0b1330', '#1f4a5e', stars('#e6fbff')),
    `<path d="M-20 440L120 210L230 350L370 160L520 340L670 180L800 340L910 220L1044 420V600H-20Z" fill="#5a7aa6"/><path d="M120 210L82 272L112 262L136 284L160 268ZM370 160L318 230L356 218L384 244L418 226ZM670 180L622 240L660 230L690 252L716 236ZM910 220L874 272L906 262L930 278L950 266Z" fill="#f4fbff"/>${seq(12).map((k) => pine(40 + k * 88, 452 + (k % 3) * 10, 0.7, '#1f4a4a')).join('')}`,
    `${hill(490, 20, '#dcebf4')}<path d="M250 600Q300 400 512 392T774 600Z" fill="#f4fbff"/><path d="M330 470V424H694V470Q512 500 330 470Z" fill="#8a93ad"/>${seq(10).map((k) => `<rect x="${332 + k * 37}" y="412" width="22" height="16" fill="#8a93ad"/>`).join('')}${town('#f2e3c4', '#a34a3c', '#ffcf5a', 14, 30)}`,
    `<path d="M182 600C140 360 250 190 512 186S884 360 842 600L770 600C800 400 720 262 512 258S224 400 254 600Z" fill="#5cf0b8" opacity=".62"/><path d="M212 600C180 390 280 230 512 226S844 390 812 600L786 600C810 410 720 292 512 288S214 410 238 600Z" fill="#7fb4ff" opacity=".6"/><path d="M160 560C120 320 250 150 512 146S904 320 864 560" fill="none" stroke="#c79bff" stroke-width="16" opacity=".7"/>`,
    `${[[30, 600, 2.2], [104, 610, 1.6], [994, 600, 2.2], [920, 610, 1.6]].map(([x, y, s]) => pine(x, y, s, '#24584f')).join('')}<path d="M-10 552Q160 520 330 556T700 556T1034 544V600H-10Z" fill="#fbfeff"/>${seq(9).map((k) => bloom(190 + k * 80, 562 + (k % 3) * 6, 11, '#bfe6ff', '#fff', 6)).join('')}`,
  ],
  mist: () => [
    sky('dusk', '#1f4a5a', '#8fc0b8', `<circle cx="790" cy="96" r="38" fill="#fbf6e0"/>${cloud(240, 130, 1, '#cfe4e0', 0.5)}`),
    `<g fill="#e6f2f0"><path d="M512 70C660 70 720 170 716 260C860 300 950 380 990 600H34C74 380 164 300 308 260C304 170 364 70 512 70Z"/><circle cx="392" cy="122" r="34"/><circle cx="632" cy="122" r="34"/></g><path d="M440 62L462 14L512 50L562 14L584 62Z" fill="#f2c14e"/><circle cx="452" cy="190" r="13" fill="#3a5a66"/><circle cx="572" cy="190" r="13" fill="#3a5a66"/><path d="M426 158q26 -12 48 4M548 146q28 -14 52 -2" stroke="#3a5a66" stroke-width="9" fill="none" stroke-linecap="round"/><ellipse cx="512" cy="226" rx="22" ry="15" fill="#3a5a66"/><path d="M476 256q36 26 72 0" stroke="#3a5a66" stroke-width="7" fill="none" stroke-linecap="round"/>`,
    `${hill(410, 46, '#2f6458')}${seq(13).map((k) => pine(30 + k * 80, 440 + (k % 4) * 12, 0.75, '#24524a')).join('')}${hill(474, 26, '#cfe2de', 1)}`,
    `${hill(520, 16, '#3d7462')}<path d="M300 600C380 540 470 560 512 520S640 500 700 480L740 486C690 520 600 530 560 560S430 590 400 600Z" fill="#c9b48a"/>${[[330, 540], [600, 516], [724, 484]].map(([x, y]) => `<path d="M${x} ${y}V${y - 70}" stroke="#4a3a2a" stroke-width="7"/><circle cx="${x}" cy="${y - 80}" r="24" fill="#ffd57a" opacity=".45"/><circle cx="${x}" cy="${y - 80}" r="11" fill="#fff0b8"/>`).join('')}<path d="M470 530V430" stroke="#6b4a2a" stroke-width="9"/><path d="M420 440h84l16 12l-16 12h-84ZM530 474h-74l-16 11l16 11h74Z" fill="#b98a52"/>`,
    `${curtains('#2f5f56', ['#dff0ec', '#a9cfe0'], '#f2dc9a')}${cloud(220, 560, 1.9, '#f4fbfa', 0.95)}${cloud(560, 574, 2, '#f4fbfa', 0.95)}${cloud(860, 562, 1.8, '#f4fbfa', 0.95)}`,
  ],
  nectar: () => [
    sky('morn', '#74bdec', '#ffe9c0', `${cloud(170, 120, 1.1, '#ffe3ea')}${cloud(860, 150, 1, '#ffe3ea')}`),
    `${seq(9).map((k) => { const x = 60 + k * 113; return `<path d="M${x} 470C${x} 340 ${512 + (x - 512) * 0.5} 300 ${512 + (x - 512) * 0.2} 210" stroke="#ffcf4a" stroke-width="13" fill="none" stroke-linecap="round" opacity=".85"/>`; }).join('')}<g transform="translate(512 150)"><path d="M-170 76L-190 -60L-104 4L-52 -108L0 -4L52 -108L104 4L190 -60L170 76Z" fill="#ffbf2e"/>${[-126, -84, -42, 0, 42, 84, 126].map((x) => `<path d="M${x} 22l21 12v24l-21 12l-21 -12v-24Z" fill="#ffdc7a" stroke="#d98a17" stroke-width="6"/>`).join('')}${[-190, -52, 52, 190].map((x, k) => `<circle cx="${x}" cy="${k % 3 ? -112 : -66}" r="15" fill="#ff8fa6"/>`).join('')}</g>`,
    `${hill(400, 52, '#7cbf62')}${town('#fff4d6', '#d9727c', '#8a4a50', 0, 4)}${hill(452, 34, '#5fa952', 1)}${seq(16).map((k) => bloom(36 + k * 64, 470 + ((k * 29) % 44), 13, ['#ff9ab0', '#fff', '#c9a7ff', '#ffb35c'][k % 4], '#ffd45e', 6)).join('')}`,
    `${hill(526, 14, '#4a9447')}${[[280, 510, '#ff8fa6'], [430, 500, '#c9a7ff'], [600, 504, '#ffb35c'], [748, 510, '#ff8fa6']].map(([x, y, c]) => `<path d="M${x} 580V${Number(y) - 40}" stroke="#3a7a38" stroke-width="12"/>${bloom(Number(x), Number(y) - 60, 40, String(c), '#ffd45e', 8)}`).join('')}`,
    curtains('#3f8a44', ['#ff8fa6', '#c9a7ff', '#fff0f4'], '#ffd45e', 1.15),
  ],
  toll: () => [
    sky('late', '#1f1442', '#7a4a90', `${stars('#fff1c8')}<path d="M806 60a48 48 0 1 0 40 74a38 38 0 1 1 -40 -74Z" fill="#fff1c8"/>`),
    `<path d="M512 60C420 60 380 130 384 176L640 176C644 130 604 60 512 60Z" fill="#8a3a9e"/><path d="M392 172Q512 214 632 172L648 208Q512 250 376 208Z" fill="#f2c14e"/><path d="M380 206C250 280 220 450 300 540H724C804 450 774 280 644 206Q512 248 380 206Z" fill="#7a2f8e"/><path d="M430 250C380 320 372 440 408 520" stroke="#a55abb" stroke-width="18" fill="none" stroke-linecap="round"/><circle cx="512" cy="360" r="62" fill="#ffcf4a" stroke="#c98a17" stroke-width="9"/><path d="M512 326v68M490 342h36q12 0 12 10t-12 10h-28q-12 0 -12 10t12 10h38" stroke="#a86a10" stroke-width="0" fill="none"/><path d="M512 322l11 25l27 3l-20 18l6 27l-24 -14l-24 14l6 -27l-20 -18l27 -3Z" fill="#c98a17"/>`,
    `${hill(420, 44, '#3a2462')}<path d="M-10 462C160 410 300 440 420 450S700 440 800 430S960 420 1034 424" stroke="#c9a77f" stroke-width="22" fill="none"/>${town('#5a3a7a', '#2a1a4a', '#ffd57a', 0, 24)}${[[150, 440], [806, 430]].map(([x, y]) => `<g transform="translate(${x} ${y})"><rect x="-8" y="-60" width="16" height="66" fill="#5b2a6e"/><path d="M0 -50h104v14h-104Z" fill="#fff"/>${seq(4).map((k) => `<path d="M${10 + k * 26} -50h13l-8 14h-13Z" fill="#d8404e"/>`).join('')}<circle cy="-66" r="10" fill="#f2c14e"/></g>`).join('')}`,
    `${hill(522, 16, '#2a1a4a')}<g transform="translate(400 520)"><rect x="-14" y="-110" width="28" height="112" rx="5" fill="#8a3a9e" stroke="#f2c14e" stroke-width="6"/><circle cy="-124" r="17" fill="#f2c14e"/><path d="M14 -96h230v24h-230Z" fill="#fff"/>${seq(6).map((k) => `<path d="M${26 + k * 38} -96h20l-12 24h-20Z" fill="#d8404e"/>`).join('')}</g>${[[300, 540], [350, 552], [640, 548], [720, 536], [690, 556]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="17" ry="11" fill="#ffcf4a" stroke="#c98a17" stroke-width="4"/>`).join('')}`,
    `${[1, -1].map((f) => { const X = (x: number) => (f === 1 ? x : 1024 - x); return `<path d="M${X(-10)} -10H${X(190)}Q${X(180)} 160 ${X(80)} 250Q${X(130)} 420 ${X(150)} 600H${X(-10)}Z" fill="#6b2f86"/><path d="M${X(60)} -10Q${X(70)} 140 ${X(30)} 240M${X(120)} -10Q${X(120)} 120 ${X(60)} 236M${X(40)} 270Q${X(70)} 430 ${X(70)} 600M${X(76)} 270Q${X(110)} 430 ${X(112)} 600" stroke="#4d1f64" stroke-width="10" fill="none"/><path d="M${X(-10)} 236Q${X(40)} 270 ${X(92)} 240" stroke="#f2c14e" stroke-width="15" fill="none"/>${bloom(X(84), 246, 21, '#e0566e', '#ffd57a', 7)}`; }).join('')}<path d="M-10 560Q250 540 512 558T1034 556V600H-10Z" fill="#3a1f5a"/>${seq(8).map((k) => bloom(200 + k * 88, 566, 14, k % 2 ? '#e0566e' : '#ffd0da', '#ffd57a', 6)).join('')}`,
  ],
  winter: () => [
    sky('ice', '#5a94c8', '#e8f6ff', `${cloud(190, 110, 1.2, '#fff', 0.8)}${cloud(850, 130, 1, '#fff', 0.8)}<path d="M0 90C200 20 330 160 512 90S840 40 1024 110v40C860 90 700 150 512 130S200 80 0 140Z" fill="#8ff0c8" opacity=".5"/>`),
    `<path d="M200 600L290 330L350 380L440 130L512 210L584 110L680 370L740 310L830 600Z" fill="#8fc8ea"/><path d="M440 130L400 240L450 220L470 260L512 210ZM584 110L512 210L560 250L600 224L630 244Z" fill="#fff"/><path d="M350 380L320 600M512 210L500 600M680 370L700 600" stroke="#5f9ecb" stroke-width="8" fill="none"/><path d="M130 250C190 120 380 40 640 70S960 200 900 300C880 200 760 130 600 130S250 180 220 300Z" fill="#fff" opacity=".85"/>`,
    `${hill(420, 44, '#d8ebf6')}${town('#e8d3b0', '#ffffff', '#ffcf5a', 0, 30)}${seq(6).map((k) => pine([90, 180, 250, 770, 850, 940][k], 462 + (k % 2) * 12, 0.9, '#6fa3a0')).join('')}${hill(484, 24, '#f4fbff', 1)}`,
    `${hill(530, 12, '#e4f2fa')}<g transform="translate(512 500)">${cap(0, 0, 1.5)}${[-30, 0, 30].map((x) => `<path d="M${x} -24q14 -20 0 -40t0 -40" stroke="#fff" stroke-width="9" fill="none" stroke-linecap="round" opacity=".9"/>`).join('')}</g>${[[330, 530, '#e7b13e'], [390, 536, '#8a93ad'], [640, 536, '#e7b13e'], [700, 530, '#8a93ad']].map(([x, y, c]) => `<g transform="translate(${x} ${y})"><ellipse rx="22" ry="27" cy="-22" fill="${c}"/><circle cy="-58" r="19" fill="${c}"/><path d="M-21 -44q21 14 42 0l-2 12q-19 10 -38 0Z" fill="#d8404e"/><circle cx="-7" cy="-60" r="3" fill="#2a1206"/><circle cx="7" cy="-60" r="3" fill="#2a1206"/></g>`).join('')}`,
    `<path d="M-10 -10H1034V${20}${seq(20).map((k) => `L${1010 - k * 52} ${k % 2 ? 26 : 70 + ((k * 31) % 40)}`).join('')}L-10 20Z" fill="#dff3ff"/>${[1, -1].map((f) => `<ellipse cx="${f === 1 ? 40 : 984}" cy="600" rx="190" ry="130" fill="#fff"/>`).join('')}<path d="M-10 556Q250 530 512 560T1034 552V600H-10Z" fill="#fff"/>${[[70, 470], [130, 520], [954, 470], [894, 520]].map(([x, y]) => bloom(x, y, 25, '#8fc8ea', '#fff', 7)).join('')}<g transform="translate(860 560)"><circle cy="-26" r="32" fill="#fff" stroke="#cfe6f4" stroke-width="4"/><circle cy="-78" r="23" fill="#fff" stroke="#cfe6f4" stroke-width="4"/><path d="M-20 -96h40l-6 -26h-28Z" fill="#c9683a"/><circle cx="-8" cy="-80" r="3.5" fill="#2a1206"/><circle cx="8" cy="-80" r="3.5" fill="#2a1206"/><path d="M0 -74l20 5l-20 5Z" fill="#ef8a2c"/></g>`,
  ],
};
const paper = (inner: string): Element => svg(`<svg viewBox="0 0 1024 576" class="popcut" aria-hidden="true">${inner}</svg>`);

const BOOK = `<svg viewBox="0 0 1024 300" class="popbookart" aria-hidden="true"><defs><linearGradient id="pop-l" x1="0" x2="1"><stop offset="0" stop-color="#f7ebcb"/><stop offset=".86" stop-color="#ecd9a8"/><stop offset="1" stop-color="#b99a5e"/></linearGradient><linearGradient id="pop-r" x1="1" x2="0"><stop offset="0" stop-color="#f7ebcb"/><stop offset=".86" stop-color="#ecd9a8"/><stop offset="1" stop-color="#b99a5e"/></linearGradient></defs>
  <path d="M112 62Q300 26 512 60Q724 26 912 62L1010 262Q760 226 512 282Q264 226 14 262Z" fill="#2f5a35"/><path d="M112 62Q300 26 512 60Q724 26 912 62L1010 262Q760 226 512 282Q264 226 14 262Z" fill="none" stroke="#e7b13e" stroke-width="5"/>
  <path d="M126 58Q320 18 512 56V268Q270 212 34 246Z" fill="url(#pop-l)"/><path d="M898 58Q704 18 512 56V268Q754 212 990 246Z" fill="url(#pop-r)"/><path d="M512 56V268" stroke="#8a6a34" stroke-width="3"/>
  <path d="M34 246Q270 212 512 268Q754 212 990 246" fill="none" stroke="#cdb57d" stroke-width="7"/></svg>`;
const COVER = `<svg viewBox="0 0 300 340" class="popcoverart" aria-hidden="true"><rect x="4" y="6" width="292" height="330" rx="16" fill="#24482a"/><rect x="14" y="16" width="272" height="310" rx="11" fill="#33663b" stroke="#e7b13e" stroke-width="5"/>${[[22, 24], [278, 24], [22, 318], [278, 318]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="17" fill="#e7b13e"/>`).join('')}${bloom(150, 170, 58, '#b4a7d6', '#ffd57a', 9)}${bloom(150, 170, 34, '#e8e0ff', '#ffd57a', 9)}${seq(8).map((k) => leaf(150 + Math.round(92 * Math.cos((k * Math.PI) / 4)), 170 + Math.round(92 * Math.sin((k * Math.PI) / 4)), 34, 90 + k * 45, '#86cf86')).join('')}</svg>`;

/* ---------------------------------------------------------------- the pictures */

const here = new Map<string, HTMLImageElement>(), coming = new Map<string, Promise<HTMLImageElement | null>>();
function picture(name: string): Promise<HTMLImageElement | null> {
  let p = coming.get(name);
  if (!p) {
    p = (async () => {
      for (const host of hosts()) {
        const im = await new Promise<HTMLImageElement | null>((done) => { const x = new Image(), late = setTimeout(() => done(null), 9000); x.onload = () => { clearTimeout(late); x.decode().then(() => done(x), () => done(x)); }; x.onerror = () => { clearTimeout(late); done(null); }; x.src = cdnUrl(host, POPUP_REF, `play/popup/${name}.webp`); });
        if (im) { here.set(name, im); return im; }
      }
      coming.delete(name); // another visit may try again
      return null;
    })();
    coming.set(name, p);
  }
  return p;
}
const layersOf = (id: SceneId) => seq(5).map((k) => `${id}-${k + 1}`);
/** Bring a scene's pictures ahead of its morning. */
export function warmScene(id: SceneId | undefined): void { if (id && POPPED.includes(id)) for (const n of [...layersOf(id), ...(BOOK_PAINTED ? ['cover', 'open'] : [])]) void picture(n); }

/* ---------------------------------------------------------------- the book */

const EYE = 1300, DEEP = 36; // how far away the eye is, and from one layer to the next, in pixels
export const OPENING = 1250, EACH = 640, RISE = 1500; // ms: the book opens, a layer stands up, the star comes in
/** When everything is standing. */
export const BUILT = OPENING + 4 * EACH + RISE;

/** The book, shut; then it opens, and the scene builds itself. `hurry` stands it all up at once. */
export function popBook(id: SceneId): { el: HTMLElement; hurry: () => void; ms: number } {
  const still = lessMotion(), S = SCENES[id], order = seq(5).filter((k) => k !== S.star), at = (k: number) => OPENING + (k === S.star ? 4 * EACH : order.indexOf(k) * EACH);
  const pics = layersOf(id).map((n) => here.get(n)), own = POPPED.includes(id) && pics.every(Boolean), drawn = own ? [] : DRAWN[id]();
  const layer = (k: number) => {
    const z = k * DEEP, art = own ? h('img', { class: 'popcut', src: pics[k]!.src, alt: '', draggable: 'false' }) : paper(drawn[k]);
    return h('div', { class: `poplayer ${k === S.star ? `star ${S.by}` : ''} ${k ? '' : 'back'}`, style: `--z:${z}px;--s:${(EYE - z) / EYE};--at:${at(k)}ms` }, h('div', { class: 'popfold' }, h('div', { class: 'popin' }, art)));
  };
  const open = here.get('open'), shut = here.get('cover');
  const el = h('div', { class: `popstage ${still ? 'up' : ''}`, role: 'img', 'aria-label': S.says },
    h('div', { class: 'popglow' }),
    h('div', { class: 'popbook' }, open ? h('img', { class: 'popbookart', src: open.src, alt: '', draggable: 'false' }) : svg(BOOK)),
    h('div', { class: 'poprig' }, h('div', { class: 'popturn' }, ...seq(5).map(layer))),
    h('div', { class: 'popsparks', 'aria-hidden': 'true' }, ...seq(18).map((k) => h('i', { style: `left:${10 + ((k * 137) % 81)}%;top:${8 + ((k * 71) % 58)}%;animation-delay:${OPENING + 4 * EACH + 500 + ((k * 173) % 1300)}ms` }))),
    h('div', { class: 'popcover' }, shut ? h('img', { class: 'popcoverart', src: shut.src, alt: '', draggable: 'false' }) : svg(COVER)));
  const timers: number[] = [];
  if (!still) {
    timers.push(window.setTimeout(() => { if (el.isConnected) folded('open'); }, 420));
    order.forEach((k, i) => timers.push(window.setTimeout(() => { if (el.isConnected) folded('up', i); }, at(k) + 120)));
    timers.push(window.setTimeout(() => { if (el.isConnected) folded('star'); }, at(S.star) + 250));
  }
  return { el, ms: still ? 0 : BUILT, hurry: () => { if (el.classList.contains('up')) return; timers.forEach(clearTimeout); el.classList.add('up'); folded('star'); } };
}

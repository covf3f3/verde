/** Verde · coded emblems for the two peoples and the ruler's three-leaf staff. */

export const HIVE = `<svg viewBox="0 0 120 120" class="emblem" aria-hidden="true">
<defs><linearGradient id="hx" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd66b"/><stop offset="1" stop-color="#d98a14"/></linearGradient></defs>
<g stroke="#7a4a08" stroke-width="3" fill="url(#hx)">
<path d="M60 14l20 11.5v23L60 60 40 48.5v-23z"/><path d="M38 52l20 11.5v23L38 98 18 86.5v-23z"/><path d="M82 52l20 11.5v23L82 98 62 86.5v-23z"/>
</g>
<g transform="translate(60 66)">
<ellipse cx="-11" cy="-12" rx="11" ry="7" fill="#eaf6ff" stroke="#5a7a90" stroke-width="2" transform="rotate(-25 -11 -12)"/>
<ellipse cx="11" cy="-12" rx="11" ry="7" fill="#eaf6ff" stroke="#5a7a90" stroke-width="2" transform="rotate(25 11 -12)"/>
<ellipse cx="0" cy="2" rx="11" ry="15" fill="#ffcf3a" stroke="#2a1d05" stroke-width="3"/>
<path d="M-10-3h20M-10 6h20" stroke="#2a1d05" stroke-width="4"/>
<circle cx="0" cy="-15" r="7" fill="#2a1d05"/><circle cx="-2.5" cy="-16" r="1.6" fill="#fff"/><circle cx="2.5" cy="-16" r="1.6" fill="#fff"/>
</g></svg>`;

export const BRAMBLE = `<svg viewBox="0 0 120 120" class="emblem" aria-hidden="true">
<circle cx="60" cy="60" r="44" fill="#2d5a33" stroke="#173a1c" stroke-width="3"/>
<path d="M30 86C40 60 76 78 70 52S44 34 60 24" fill="none" stroke="#6b3d1e" stroke-width="7" stroke-linecap="round"/>
<g fill="#6b3d1e"><path d="M40 70l-9-3 7-6z"/><path d="M58 68l3 9 5-8z"/><path d="M69 47l9-2-5-7z"/><path d="M55 38l-9-1 5-7z"/></g>
<g fill="#8ad06a" stroke="#2f6a22" stroke-width="2"><path d="M70 58c10-6 18-2 20 4-8 4-15 3-20-4z"/><path d="M48 50c-9-5-16-1-18 5 8 3 14 2 18-5z"/></g>
<g stroke="#4a0f2a" stroke-width="2"><circle cx="38" cy="88" r="6" fill="#7b2a8c"/><circle cx="47" cy="91" r="6" fill="#5c1f6e"/><circle cx="42" cy="81" r="5" fill="#9a3aab"/></g>
<g transform="translate(62 22)"><circle r="10" fill="#e0425c" stroke="#7a1428" stroke-width="2"/><path d="M-4-2c3-5 9-3 7 2-2 4-8 2-7-2z" fill="#ff8aa0"/></g>
</svg>`;

/** The sapling staff: one leaf per chosen talent; empty leaves are dashed outlines. */
export function staff(icons: string[]): string {
  // Three leaves the student fills, one talent each (M3v). Each leaf's middle is where its talent sits.
  const spots: [number, number, number][] = [[66, 62, -1], [214, 118, 1], [62, 196, -1]];
  const leaf = 'M0 46C-46 34-48-18 0-50C48-18 46 34 0 46Z';
  const leaves = spots.map(([x, y, s], i) => `<g transform="translate(${x} ${y})">
<path d="M${s * -10} 40Q${s * -34} 62 ${140 - x} ${54}" fill="none" stroke="#6b3d1e" stroke-width="7" stroke-linecap="round"/>
${icons[i] ? `<g transform="rotate(${s * 14})"><path d="${leaf}" fill="#6cc65a" stroke="#255a1c" stroke-width="4"/><path d="M0 42V-40M0 18L-24-4M0 18L24-4M0-6L-18-24M0-6L18-24" stroke="#3f8f33" stroke-width="3" fill="none" opacity=".7"/></g><circle r="25" fill="#f8efd0" stroke="#255a1c" stroke-width="3"/><text y="11" text-anchor="middle" font-size="30">${icons[i]}</text>`
    : `<path d="${leaf}" transform="rotate(${s * 14})" fill="#0b1f1266" stroke="#9fd48f" stroke-width="3" stroke-dasharray="8 7"/>`}</g>`).join('');
  return `<svg viewBox="0 0 280 420" class="staff" aria-hidden="true">
<path d="M142 412C130 330 156 262 140 196S152 92 138 40" fill="none" stroke="#4a2a13" stroke-width="22" stroke-linecap="round"/>
<path d="M142 412C130 330 156 262 140 196S152 92 138 40" fill="none" stroke="#9a6236" stroke-width="12" stroke-linecap="round"/>
<path d="M138 42C120 20 142 0 160 12S160 44 146 34" fill="none" stroke="#4a2a13" stroke-width="16" stroke-linecap="round"/><path d="M138 42C120 20 142 0 160 12S160 44 146 34" fill="none" stroke="#9a6236" stroke-width="8" stroke-linecap="round"/>
${leaves}</svg>`;
}

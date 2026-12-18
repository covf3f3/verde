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
export function staff(grown: number): string {
  const spots: [number, number, number][] = [[72, 36, -35], [104, 58, 30], [70, 82, -40]];
  const leaves = spots.map(([x, y, r], i) => i < grown
    ? `<path d="M0 0c10-14 34-14 40 0-6 14-30 14-40 0z" transform="translate(${x} ${y}) rotate(${r})" fill="#7fd36b" stroke="#2f6a22" stroke-width="3"/>
       <path d="M2 0h34" transform="translate(${x} ${y}) rotate(${r})" stroke="#2f6a22" stroke-width="2"/>`
    : `<path d="M0 0c10-14 34-14 40 0-6 14-30 14-40 0z" transform="translate(${x} ${y}) rotate(${r})" fill="none" stroke="#c4b9e2" stroke-width="3" stroke-dasharray="6 5"/>`).join('');
  return `<svg viewBox="0 0 170 320" class="staff" aria-hidden="true">
<path d="M88 316C80 250 98 200 86 150S96 80 90 40" fill="none" stroke="#5a3418" stroke-width="16" stroke-linecap="round"/>
<path d="M88 316C80 250 98 200 86 150S96 80 90 40" fill="none" stroke="#9a6236" stroke-width="7" stroke-linecap="round"/>
<path d="M90 62L74 40M92 84l14-22M88 104L74 82" stroke="#6b3d1e" stroke-width="6" stroke-linecap="round"/>
${leaves}</svg>`;
}

/**
 * Verde · coded portraits for the two bolder rivals (M3i), until Sean's paintings come. The same shape as a painted one
 * (art.ts), so they talk: a picture, and a see-through patch that opens the mouth. A painting with the same name replaces
 * it the moment it's in art/rivals.
 */
const uri = (body: string, w = 500, h = 500): string => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${body}</svg>`)}`;
const frame = '<rect x="7" y="7" width="486" height="486" rx="10" fill="none" stroke="#7a5312" stroke-width="14"/><rect x="7" y="7" width="486" height="486" rx="10" fill="none" stroke="#f2c14e" stroke-width="8"/>';

/** Count Antonio: a slim dark ant by moonlight, with a high velvet collar, a monocle and a curled mustache. */
const antonio = `<defs><linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d1638"/><stop offset="1" stop-color="#4b2a5e"/></linearGradient><linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6a3140"/><stop offset="1" stop-color="#2b1220"/></linearGradient></defs>
<rect width="500" height="500" fill="url(#a)"/><circle cx="392" cy="104" r="52" fill="#f6ecc6"/><circle cx="372" cy="92" r="46" fill="#241a40"/>
<path d="M0 0H86C70 130 78 260 34 500H0Z" fill="#6d1f3c"/><path d="M34 0h22c-12 150-6 280-40 500H0V330C28 220 20 100 34 0Z" fill="#8b2b4e"/>
<path d="M112 500C120 392 168 344 250 344s130 48 138 156Z" fill="#241436"/><path d="M96 500C78 380 96 300 150 262c14 60 48 92 100 108 52-16 86-48 100-108 54 38 72 118 54 238h-58c-10-60-40-96-96-108-56 12-86 48-96 108Z" fill="#6b2f86" stroke="#f2c14e" stroke-width="7"/>
<path d="M214 372h72l-14 40h-44ZM224 412h52l22 66-48 22-48-22Z" fill="#fbf5e6"/><path d="M250 372v112" stroke="#d9cfb4" stroke-width="5"/><circle cx="250" cy="396" r="13" fill="#d8394f" stroke="#f2c14e" stroke-width="5"/>
<path d="M206 118C190 66 150 48 112 66c-20 10-16 38 6 36M294 118c16-52 56-70 94-52 20 10 16 38-6 36" fill="none" stroke="#7a3f52" stroke-width="13" stroke-linecap="round"/>
<path d="M250 98c78 0 112 54 104 122-7 62-48 116-104 116s-97-54-104-116C138 152 172 98 250 98Z" fill="url(#b)"/><path d="M176 156c14-28 44-42 82-40-40 12-62 30-72 60Z" fill="#8d4a58" opacity=".7"/>
<ellipse cx="203" cy="204" rx="31" ry="27" fill="#fbf5e6"/><ellipse cx="297" cy="204" rx="31" ry="27" fill="#fbf5e6"/><circle cx="211" cy="208" r="13" fill="#17101d"/><circle cx="305" cy="208" r="13" fill="#17101d"/><circle cx="215" cy="203" r="4" fill="#fff"/><circle cx="309" cy="203" r="4" fill="#fff"/>
<path d="M170 196c10-22 54-26 66-6l-2 8c-18-8-44-8-62 4ZM330 196c-10-22-54-26-66-6l2 8c18-8 44-8 62 4Z" fill="#4a1e2c"/><path d="M168 164c18-16 46-16 66 4M266 158c24-22 52-20 68 2" fill="none" stroke="#1d0c15" stroke-width="10" stroke-linecap="round"/>
<circle cx="297" cy="206" r="41" fill="#bfe6ff" fill-opacity=".16" stroke="#f2c14e" stroke-width="7"/><path d="M334 224c22 50 18 92 4 130" fill="none" stroke="#f2c14e" stroke-width="4" stroke-dasharray="5 6"/>
<path d="M250 262c-18-14-44-12-64 6-14 12-34 8-34-10M250 262c18-14 44-12 64 6 14 12 34 8 34-10" fill="none" stroke="#17101d" stroke-width="13" stroke-linecap="round"/><path d="M222 292c18 12 40 12 62-4" fill="none" stroke="#17101d" stroke-width="7" stroke-linecap="round"/>${frame}`;
const antonioMouth = '<path d="M4 8C24 2 52 0 72 2c-4 22-18 32-34 32S10 26 4 8Z" fill="#3b0d1a" stroke="#17101d" stroke-width="5"/><path d="M22 26c10-8 24-8 32-2-8 8-24 10-32 2Z" fill="#d8576b"/>';

/** Emperor Peng: an emperor penguin with his beak in the air, a crown of icicles and a cloak of snow. Nothing from any real country. */
const peng = `<defs><linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b3f7a"/><stop offset=".7" stop-color="#6fb3dd"/><stop offset="1" stop-color="#e6f6fd"/></linearGradient><linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffc93a"/><stop offset="1" stop-color="#fff3d2"/></linearGradient></defs>
<rect width="500" height="500" fill="url(#a)"/><path d="M0 96c110-60 210 50 330-6 70-32 120-20 170 8v40c-60-34-110-30-168-4C220 184 120 80 0 146Z" fill="#8ff0c8" opacity=".4"/>
<path d="M0 372 96 214l74 112 62-84 98 128 78-116 92 130v116H0Z" fill="#c9e8f7"/><path d="m96 214 32 50-26 18-34-14ZM232 242l34 46-36 12-24-16ZM408 254l30 44-32 14-26-20Z" fill="#fff"/>
<path d="M84 500c-6-116 34-188 100-206h132c66 18 106 90 100 206Z" fill="#17202e"/><path d="M158 500c-8-96 22-170 92-170s100 74 92 170Z" fill="#fdfdf8"/><path d="M176 352c40-26 108-26 148 0-34 34-114 34-148 0Z" fill="url(#b)"/>
<path d="M62 500C44 398 84 316 158 288c-10 70-8 140 6 212ZM438 500c18-102-22-184-96-212 10 70 8 140-6 212Z" fill="#dff2fb" stroke="#8fc4e4" stroke-width="6"/><g fill="#6aa7cf"><circle cx="112" cy="372" r="6"/><circle cx="96" cy="430" r="6"/><circle cx="138" cy="410" r="6"/><circle cx="388" cy="372" r="6"/><circle cx="404" cy="430" r="6"/><circle cx="362" cy="410" r="6"/></g>
<path d="M186 372 250 436l64-64" fill="none" stroke="#3a6fb4" stroke-width="12"/><circle cx="250" cy="446" r="25" fill="#bfe6fa" stroke="#3a6fb4" stroke-width="6"/><path d="M250 428v36M234 437l32 18M266 437l-32 18" stroke="#3a6fb4" stroke-width="5" stroke-linecap="round"/>
<path d="M250 112c76 0 106 58 102 122-4 58-44 98-102 98s-98-40-102-98c-4-64 26-122 102-122Z" fill="#17202e"/><path d="M160 214c-6 46 12 88 48 106-16-30-22-62-16-98ZM340 214c6 46-12 88-48 106 16-30 22-62 16-98Z" fill="#ffb02e"/>
<ellipse cx="210" cy="200" rx="23" ry="20" fill="#fff"/><ellipse cx="290" cy="200" rx="23" ry="20" fill="#fff"/><circle cx="213" cy="207" r="10" fill="#101722"/><circle cx="287" cy="207" r="10" fill="#101722"/><path d="M184 196c10-20 42-24 52-6v8c-18-6-34-4-52 6ZM316 196c-10-20-42-24-52-6v8c18-6 34-4 52 6Z" fill="#2c394d"/>
<path d="M214 252c12-30 22-46 36-46s24 16 36 46c-22 12-50 12-72 0Z" fill="#3a4152"/><path d="M216 252c22 12 46 12 68 0" fill="none" stroke="#ff9d2e" stroke-width="9" stroke-linecap="round"/>
<path d="m168 128 6-74 34 42 18-68 24 56 24-56 18 68 34-42 6 74c-50-22-114-22-164 0Z" fill="#c8ecfb" stroke="#5a9ccb" stroke-width="6" stroke-linejoin="round"/><path d="M174 122c48-18 104-18 152 0l2 18c-50-20-106-20-156 0Z" fill="#fff" stroke="#5a9ccb" stroke-width="5"/><path d="m250 66 13 22-13 24-13-24Z" fill="#3a6fb4"/>${frame}`;
const pengMouth = '<path d="M2 6C24 0 52 0 74 6 66 34 52 44 38 44S10 34 2 6Z" fill="#4a1020" stroke="#ff9d2e" stroke-width="6"/><path d="M24 32c8-8 20-8 28 0-8 8-20 8-28 0Z" fill="#e2647a"/>';

export const CODED: Record<string, { portrait: string; mouth: { src: string; x: number; y: number; w: number; h: number }; size: [number, number] }> = {
  'rival-antonio': { portrait: uri(antonio), mouth: { src: uri(antonioMouth, 76, 38), x: 214, y: 282, w: 76, h: 38 }, size: [500, 500] },
  'rival-peng': { portrait: uri(peng), mouth: { src: uri(pengMouth, 76, 48), x: 212, y: 246, w: 76, h: 48 }, size: [500, 500] },
};

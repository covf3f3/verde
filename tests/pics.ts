/** The pictures by the names their tools gave them, `.webp`, whichever of the two formats is there (tools/art/lighter.py, M5d). */
import * as fs from 'node:fs';
import { createRequire } from 'node:module';
const { media } = createRequire(import.meta.url)('../tools/media.cjs') as { media: (f: string) => string };
const real = (p: string) => (/\.webp$/.test(p) && !fs.existsSync(p) ? p.replace(/\.webp$/, '.avif') : p);
export const existsSync = (p: string): boolean => fs.existsSync(real(p));
export const statSync = (p: string): fs.Stats => fs.statSync(real(p));
export const readdirSync = (p: string): string[] => fs.readdirSync(p).map((n) => n.replace(/\.avif$/, '.webp'));
/** How big a picture is, from the `ispe` box every .avif has. */
export function avifSize(file: string): [number, number] { const b = fs.readFileSync(file), at = b.indexOf('ispe'); if (at < 0) throw new Error(`${file} isn’t an .avif`); return [b.readUInt32BE(at + 8), b.readUInt32BE(at + 12)]; }
export { media };

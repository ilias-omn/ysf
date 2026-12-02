// Image optimisation: creates responsive WebP variants (name-480.webp, name-800.webp, …) next to each JPEG/PNG
// and recompresses oversized JPEG originals (kept as fallback and for social sharing).
// Usage: npm run images   (also called automatically by build.mjs when "sharp" is installed)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WIDTHS = [480, 800, 1200];
const MAX_ORIGINAL = 1600;          // px, longest side kept for the JPEG fallback
const JPEG_BUDGET = 160 * 1024;     // recompress originals heavier than this

export async function optimizeImages(dirs, { log = console.log } = {}) {
  let sharp;
  try { sharp = (await import('sharp')).default; } catch { return { skipped: true }; }
  sharp.cache(false);   // never keep files open (Windows locks)
  let created = 0, recompressed = 0;
  for (const dir of dirs) {
    if (!fs.existsSync(dir)) continue;
    for (const file of fs.readdirSync(dir)) {
      if (!/\.(jpe?g|png)$/i.test(file)) continue;
      const src = path.join(dir, file);
      const base = file.replace(/\.(jpe?g|png)$/i, '');
      const input = fs.readFileSync(src);   // work from memory so the file can be rewritten
      const meta = await sharp(input).metadata();
      const widths = [...new Set([...WIDTHS.filter((w) => w < meta.width), Math.min(meta.width, WIDTHS.at(-1))])];
      for (const w of widths) {
        const out = path.join(dir, `${base}-${w}.webp`);
        if (fs.existsSync(out) && fs.statSync(out).mtimeMs >= fs.statSync(src).mtimeMs) continue;
        await sharp(input).rotate().resize({ width: w, withoutEnlargement: true }).webp({ quality: 78, effort: 5 }).toFile(out);
        created++;
      }
      if (/\.jpe?g$/i.test(file) && fs.statSync(src).size > JPEG_BUDGET) {
        const buf = await sharp(input).rotate().resize({ width: MAX_ORIGINAL, height: MAX_ORIGINAL, fit: 'inside', withoutEnlargement: true })
          .jpeg({ quality: 80, mozjpeg: true, progressive: true }).toBuffer();
        if (buf.length < fs.statSync(src).size) {
          const t = fs.statSync(src).mtime;
          fs.writeFileSync(src, buf);
          // keep the old mtime so existing WebP variants are not considered stale
          fs.utimesSync(src, t, t);
          recompressed++;
        }
      }
    }
  }
  if (created || recompressed) log(`Images: ${created} WebP variant(s) created, ${recompressed} JPEG(s) recompressed`);
  return { created, recompressed };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'assets');
  const r = await optimizeImages([path.join(root, 'img'), path.join(root, 'uploads')]);
  if (r.skipped) console.log('sharp is not installed: run npm install');
}

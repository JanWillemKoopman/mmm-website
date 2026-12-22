import sharp from "sharp";
import pixelmatch from "pixelmatch";

const W = 360, BAND = 20;
export interface Region { top: number; height: number; left: number; width: number }
export interface VisualResult { score: number; regions: Region[] }

async function load(buf: Buffer) {
  const { data, info } = await sharp(buf, { limitInputPixels: 80_000_000 }).resize({ width: W }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data: new Uint8Array(data.buffer, data.byteOffset, data.length), h: info.height };
}
/**
 * Vergelijkt twee schermafbeeldingen in stroken en zoekt per strook de best passende verticale verschuiving.
 * Een ingevoegd blok maakt daardoor niet de hele rest van de pagina anders. De posities zijn een aandeel van de nieuwe afbeelding.
 */
export async function compareImages(before: Buffer, after: Buffer): Promise<VisualResult> {
  const [a, b] = await Promise.all([load(before), load(after)]), row = W * 4, changed: { y: number; l: number; r: number; share: number }[] = [];
  let drift = 0, sum = 0, bands = 0;
  const cost = (y: number, off: number) => {
    const ya = y + off; if (ya < 0 || ya + BAND > a.h) return Infinity;
    let c = 0, n = 0;
    for (let dy = 0; dy < BAND; dy += 2) for (let x = 0; x < W; x += 3) { const p = (y + dy) * row + x * 4, o = (ya + dy) * row + x * 4; c += Math.abs(b.data[p]! - a.data[o]!) + Math.abs(b.data[p + 1]! - a.data[o + 1]!) + Math.abs(b.data[p + 2]! - a.data[o + 2]!); n++; }
    return c / n;
  };
  for (let y = 0; y + BAND <= b.h; y += BAND) {
    bands++;
    let best = drift, bc = cost(y, drift);
    if (bc > 6) for (let o = -240; o <= 240; o += 1) { const c = cost(y, drift + o); if (c < bc - 0.5) { bc = c; best = drift + o; } if (bc < 2) break; }
    if (bc === Infinity) { sum += 1; changed.push({ y, l: 0, r: W, share: 1 }); continue; }
    if (bc < 6) { drift = best; if (bc < 1.5) continue; }
    const ya = y + best, diff = new Uint8Array(W * BAND * 4);
    const n = pixelmatch(a.data.subarray(ya * row, (ya + BAND) * row), b.data.subarray(y * row, (y + BAND) * row), diff, W, BAND, { threshold: 0.18, diffMask: true });
    const share = n / (W * BAND); sum += share;
    if (share > 0.04) { let l = W, r = 0; for (let i = 0; i < W * BAND; i++) if (diff[i * 4 + 3]) { const x = i % W; if (x < l) l = x; if (x > r) r = x; } changed.push({ y, l, r: r + 1, share }); }
  }
  const regions: Region[] = [];
  for (const c of changed) {
    const last = regions.at(-1), top = c.y / b.h, height = BAND / b.h;
    if (last && top - (last.top + last.height) < (BAND * 1.5) / b.h) { const r = Math.max(last.left + last.width, c.r / W); last.left = Math.min(last.left, c.l / W); last.width = r - last.left; last.height = top + height - last.top; }
    else regions.push({ top, height, left: c.l / W, width: (c.r - c.l) / W });
  }
  const lengthPenalty = Math.max(0, a.h - b.h) / Math.max(a.h, b.h);
  return { score: Math.min(1, Math.round((sum / Math.max(1, bands) + lengthPenalty * 0.5) * 10000) / 10000), regions: regions.slice(0, 40) };
}

export async function toWebp(png: Buffer, maxHeight = 12000) {
  const img = sharp(png, { limitInputPixels: 80_000_000 }), m = await img.metadata();
  const out = await (m.height! > maxHeight ? img.extract({ left: 0, top: 0, width: m.width!, height: maxHeight }) : img).webp({ quality: 68, effort: 4 }).toBuffer({ resolveWithObject: true });
  return { data: out.data, width: out.info.width, height: out.info.height };
}
/** Een vrijwel egaal beeld is een lege pagina of een mislukte weergave. */
export async function looksBlank(png: Buffer) { const s = await sharp(png, { limitInputPixels: 80_000_000 }).resize(200, 200, { fit: "fill" }).greyscale().stats(); return s.channels[0]!.stdev < 4; }

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { deflateSync } from "node:zlib";

// Editorial cartoon, drawn pixel by pixel with no image assets: a
// golden retriever planted proudly in the middle of a sofa cushion
// that has exploded, white fluff everywhere, wearing the unshakeable
// calm of a dog certain nothing happened. The burst seam, the drift
// of fluff, where the dog sits and its expression carry the joke.
// Output is a deterministic 1024x1024 PNG under 1 MiB.

const W = 1024;
const H = 1024;
type RGB = [number, number, number];
const px = new Uint8Array(W * H * 3);

function set(x: number, y: number, c: RGB) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
}
function rect(x0: number, y0: number, x1: number, y1: number, c: RGB) {
  for (let y = Math.floor(y0); y < y1; y++)
    for (let x = Math.floor(x0); x < x1; x++) set(x, y, c);
}
function ellipse(cx: number, cy: number, rx: number, ry: number, c: RGB) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const dx = (x - cx) / rx, dy = (y - cy) / ry;
      if (dx * dx + dy * dy <= 1) set(x, y, c);
    }
}
function ring(cx: number, cy: number, rx: number, ry: number, thick: number, c: RGB) {
  for (let y = Math.floor(cy - ry - thick); y <= cy + ry + thick; y++)
    for (let x = Math.floor(cx - rx - thick); x <= cx + rx + thick; x++) {
      const dx = (x - cx) / rx, dy = (y - cy) / ry;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (Math.abs(d - 1) * Math.min(rx, ry) < thick) set(x, y, c);
    }
}
// Deterministic pseudo-random so double runs are byte-identical.
let seed = 20261219;
function rand() {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;
  return seed / 0x7fffffff;
}

const WALL: RGB = [243, 234, 216];
const FLOOR: RGB = [196, 160, 120];
const SOFA: RGB = [64, 128, 116];
const SOFA_DARK: RGB = [46, 100, 90];
const CUSHION: RGB = [88, 152, 138];
const FLUFF: RGB = [252, 252, 250];
const FLUFF_SHADE: RGB = [228, 230, 232];
const GOLD: RGB = [222, 168, 84];
const GOLD_DARK: RGB = [196, 138, 62];
const GOLD_LIGHT: RGB = [240, 196, 122];
const INK: RGB = [40, 34, 28];

// Room: wall, floor, a simple picture frame for editorial context.
rect(0, 0, W, 760, WALL);
rect(0, 760, W, H, FLOOR);
rect(90, 90, 330, 300, [255, 255, 255]);
rect(90, 90, 330, 108, INK); rect(90, 282, 330, 300, INK);
rect(90, 90, 108, 300, INK); rect(312, 90, 330, 300, INK);
ellipse(210, 180, 55, 55, [240, 205, 110]);
rect(130, 235, 290, 262, [140, 170, 130]);

// Sofa: back, arms, base, two intact side cushions.
rect(120, 380, 904, 700, SOFA);
rect(120, 380, 904, 420, SOFA_DARK);
rect(80, 520, 210, 820, SOFA_DARK);
rect(814, 520, 944, 820, SOFA_DARK);
ellipse(145, 530, 68, 34, SOFA);
ellipse(879, 530, 68, 34, SOFA);
rect(120, 700, 904, 820, SOFA_DARK);
rect(210, 600, 400, 710, CUSHION);
rect(624, 600, 814, 710, CUSHION);
ring(305, 655, 88, 48, 4, SOFA_DARK);
ring(719, 655, 88, 48, 4, SOFA_DARK);

// The exploded middle cushion: torn shell, burst seam, fluff core.
rect(400, 600, 624, 710, [52, 108, 98]);
ellipse(512, 640, 150, 80, FLUFF);
ellipse(450, 610, 90, 55, FLUFF);
ellipse(580, 615, 95, 58, FLUFF);
for (let i = 0; i < 26; i++) {
  const x = 390 + rand() * 250, y = 560 + rand() * 130, r = 16 + rand() * 34;
  ellipse(x, y, r, r * 0.72, i % 3 ? FLUFF : FLUFF_SHADE);
}
// Torn fabric flaps hanging from the burst seam.
for (const [x, y, w2, h2] of [[405, 660, 60, 90], [560, 665, 55, 80], [480, 685, 70, 60]] as const) {
  for (let yy = 0; yy < h2; yy++) {
    const shrink = (yy / h2) * w2 * 0.45;
    rect(x + shrink, y + yy, x + w2 - shrink, y + yy + 1, CUSHION);
  }
}

// Fluff everywhere: sofa, arms, floor drifts, a few airborne tufts.
for (let i = 0; i < 130; i++) {
  const zone = rand();
  let x: number, y: number;
  if (zone < 0.45) { x = 120 + rand() * 790; y = 600 + rand() * 200; }
  else if (zone < 0.8) { x = 60 + rand() * 910; y = 800 + rand() * 190; }
  else { x = 200 + rand() * 630; y = 300 + rand() * 300; }
  const r = 8 + rand() * 26;
  ellipse(x, y, r, r * 0.7, rand() < 0.75 ? FLUFF : FLUFF_SHADE);
}
ellipse(512, 905, 300, 42, FLUFF);
ellipse(300, 935, 170, 30, FLUFF_SHADE);
ellipse(730, 935, 180, 30, FLUFF);

// The dog, planted proudly dead-center on the wreckage.
ellipse(512, 585, 118, 128, GOLD);            // body
ellipse(512, 620, 82, 92, GOLD_LIGHT);        // chest
ellipse(400, 680, 62, 34, GOLD_DARK);         // haunches
ellipse(624, 680, 62, 34, GOLD_DARK);
rect(452, 640, 492, 745, GOLD);               // front legs, straight and formal
rect(532, 640, 572, 745, GOLD);
ellipse(472, 752, 34, 16, GOLD_LIGHT);        // paws
ellipse(552, 752, 34, 16, GOLD_LIGHT);
for (let i = 0; i < 40; i++) {                // tail sweeping right
  const t = i / 40;
  ellipse(615 + t * 150, 690 - Math.sin(t * 2.4) * 55, 30 - t * 8, 20 - t * 5, GOLD);
}
ellipse(512, 420, 108, 98, GOLD);             // head
ellipse(408, 445, 36, 82, GOLD_DARK);         // ears, long and unbothered
ellipse(616, 445, 36, 82, GOLD_DARK);
ellipse(512, 478, 58, 42, GOLD_LIGHT);        // muzzle
ellipse(512, 452, 24, 16, INK);               // nose
ring(512, 478, 24, 13, 4, INK);               // small, satisfied smile
rect(488, 462, 536, 480, GOLD_LIGHT);
ellipse(462, 408, 13, 15, INK);               // calm eyes, looking straight at us
ellipse(562, 408, 13, 15, INK);
ellipse(466, 402, 4, 5, [255, 255, 255]);
ellipse(566, 402, 4, 5, [255, 255, 255]);
// No brows: the calm is the joke. Nothing happened here.
// One tuft of evidence stuck on his head. He has not noticed. Or has.
ellipse(560, 322, 34, 20, FLUFF);
ellipse(532, 332, 24, 15, FLUFF_SHADE);

// --- Minimal PNG encoder (CRC32 + zlib) ---
const crcTable = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c;
}
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
const raw = Buffer.alloc(H * (1 + W * 3));
for (let y = 0; y < H; y++) {
  raw[y * (1 + W * 3)] = 0;
  Buffer.from(px.buffer, y * W * 3, W * 3).copy(raw, y * (1 + W * 3) + 1);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; ihdr[9] = 2; // 8-bit truecolor
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);
if (png.length > 1048576) throw new Error(`PNG too large: ${png.length}`);
if (png[0] !== 137 || png[1] !== 80 || png[2] !== 78 || png[3] !== 71) {
  throw new Error("output is not a PNG");
}

const outputDir = process.env.OUTPUT_DIR ?? "/output";
mkdirSync(outputDir, { recursive: true });
writeFileSync(join(outputDir, "entry.png"), png);
console.log(`wrote entry.png ${W}x${H} ${png.length} bytes`);

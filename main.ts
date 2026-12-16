import * as fs from "node:fs";
import * as path from "node:path";
import { deflateSync } from "node:zlib";

// Sofa Fluff Denial: a golden retriever sitting proudly in the exploded
// middle cushion of a teal sofa, fluff absolutely everywhere, wearing
// the expression of a dog to whom nothing whatsoever has happened.
// Deterministic 1024x1024 PNG, drawn pixel by pixel from the shape
// tables below; no image assets, no fonts, no randomness beyond a
// fixed-seed generator, so every run writes identical bytes.

const SIZE = 1024;
const MAX_PNG_BYTES = 1048576;
type Colour = readonly [number, number, number];
const canvas = new Uint8Array(SIZE * SIZE * 3);

const paint = {
  wall: [243, 234, 216] as Colour,
  floor: [196, 160, 120] as Colour,
  sofa: [64, 128, 116] as Colour,
  sofaDeep: [46, 100, 90] as Colour,
  cushion: [88, 152, 138] as Colour,
  burstShell: [52, 108, 98] as Colour,
  fluff: [252, 252, 250] as Colour,
  fluffShade: [228, 230, 232] as Colour,
  gold: [222, 168, 84] as Colour,
  goldDeep: [196, 138, 62] as Colour,
  goldPale: [240, 196, 122] as Colour,
  ink: [40, 34, 28] as Colour,
  white: [255, 255, 255] as Colour,
  sun: [240, 205, 110] as Colour,
  hill: [140, 170, 130] as Colour,
};

function plot(px: number, py: number, colour: Colour): void {
  const inside = px >= 0 && py >= 0 && px < SIZE && py < SIZE;
  if (!inside) return;
  const offset = (py * SIZE + px) * 3;
  canvas[offset] = colour[0];
  canvas[offset + 1] = colour[1];
  canvas[offset + 2] = colour[2];
}

type Box = readonly [number, number, number, number, Colour];
function boxes(list: readonly Box[]): void {
  for (const box of list) {
    const [left, top, right, bottom, colour] = box;
    for (let row = Math.floor(top); row < bottom; row++) {
      for (let col = Math.floor(left); col < right; col++) {
        plot(col, row, colour);
      }
    }
  }
}

type Oval = readonly [number, number, number, number, Colour];
function ovals(list: readonly Oval[]): void {
  for (const oval of list) {
    const [cx, cy, rx, ry, colour] = oval;
    const yStart = Math.floor(cy - ry);
    const yEnd = Math.floor(cy + ry);
    const xStart = Math.floor(cx - rx);
    const xEnd = Math.floor(cx + rx);
    for (let row = yStart; row <= yEnd; row++) {
      const ny = (row - cy) / ry;
      for (let col = xStart; col <= xEnd; col++) {
        const nx = (col - cx) / rx;
        if (nx * nx + ny * ny <= 1) plot(col, row, colour);
      }
    }
  }
}

// Elliptical ring, used for cushion piping and the dog's mouth.
function outline(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  thick: number,
  colour: Colour,
): void {
  const reach = Math.min(rx, ry);
  for (let row = Math.floor(cy - ry - thick); row <= cy + ry + thick; row++) {
    const ny = (row - cy) / ry;
    for (let col = Math.floor(cx - rx - thick); col <= cx + rx + thick; col++) {
      const nx = (col - cx) / rx;
      const radial = Math.sqrt(nx * nx + ny * ny);
      if (Math.abs(radial - 1) * reach < thick) plot(col, row, colour);
    }
  }
}

// Fixed-seed generator: identical tufts on every run, byte for byte.
let rngState = 20261219;
function nextRand(): number {
  rngState = (rngState * 1103515245 + 12345) & 0x7fffffff;
  return rngState / 0x7fffffff;
}

// Room backdrop plus the little framed landscape on the wall.
boxes([
  [0, 0, SIZE, 760, paint.wall],
  [0, 760, SIZE, SIZE, paint.floor],
  [90, 90, 330, 300, paint.white],
  [90, 90, 330, 108, paint.ink],
  [90, 282, 330, 300, paint.ink],
  [90, 90, 108, 300, paint.ink],
  [312, 90, 330, 300, paint.ink],
]);
ovals([[210, 180, 55, 55, paint.sun]]);
boxes([[130, 235, 290, 262, paint.hill]]);

// Sofa carcass: back, arms, base and the two surviving side cushions.
boxes([
  [120, 380, 904, 700, paint.sofa],
  [120, 380, 904, 420, paint.sofaDeep],
  [80, 520, 210, 820, paint.sofaDeep],
  [814, 520, 944, 820, paint.sofaDeep],
]);
ovals([
  [145, 530, 68, 34, paint.sofa],
  [879, 530, 68, 34, paint.sofa],
]);
boxes([
  [120, 700, 904, 820, paint.sofaDeep],
  [210, 600, 400, 710, paint.cushion],
  [624, 600, 814, 710, paint.cushion],
]);
outline(305, 655, 88, 48, 4, paint.sofaDeep);
outline(719, 655, 88, 48, 4, paint.sofaDeep);

// Middle cushion after the incident: torn shell and a core of fluff.
boxes([[400, 600, 624, 710, paint.burstShell]]);
ovals([
  [512, 640, 150, 80, paint.fluff],
  [450, 610, 90, 55, paint.fluff],
  [580, 615, 95, 58, paint.fluff],
]);
for (let i = 0; i < 26; i++) {
  const x = 390 + nextRand() * 250;
  const y = 560 + nextRand() * 130;
  const r = 16 + nextRand() * 34;
  ovals([[x, y, r, r * 0.72, i % 3 ? paint.fluff : paint.fluffShade]]);
}
// Fabric flaps still hanging off the burst seam.
for (const [x, y, w, h] of [[405, 660, 60, 90], [560, 665, 55, 80], [480, 685, 70, 60]] as const) {
  for (let yy = 0; yy < h; yy++) {
    const shrink = (yy / h) * w * 0.45;
    boxes([[x + shrink, y + yy, x + w - shrink, y + yy + 1, paint.cushion]]);
  }
}

// Loose fluff: across the sofa, drifted on the floor, some still airborne.
for (let i = 0; i < 130; i++) {
  const zone = nextRand();
  let x: number;
  let y: number;
  if (zone < 0.45) {
    x = 120 + nextRand() * 790;
    y = 600 + nextRand() * 200;
  } else if (zone < 0.8) {
    x = 60 + nextRand() * 910;
    y = 800 + nextRand() * 190;
  } else {
    x = 200 + nextRand() * 630;
    y = 300 + nextRand() * 300;
  }
  const r = 8 + nextRand() * 26;
  ovals([[x, y, r, r * 0.7, nextRand() < 0.75 ? paint.fluff : paint.fluffShade]]);
}
ovals([
  [512, 905, 300, 42, paint.fluff],
  [300, 935, 170, 30, paint.fluffShade],
  [730, 935, 180, 30, paint.fluff],
]);

// The suspect himself, seated formally in the middle of the evidence.
ovals([
  [512, 585, 118, 128, paint.gold],
  [512, 620, 82, 92, paint.goldPale],
  [400, 680, 62, 34, paint.goldDeep],
  [624, 680, 62, 34, paint.goldDeep],
]);
boxes([
  [452, 640, 492, 745, paint.gold],
  [532, 640, 572, 745, paint.gold],
]);
ovals([
  [472, 752, 34, 16, paint.goldPale],
  [552, 752, 34, 16, paint.goldPale],
]);
for (let i = 0; i < 40; i++) {
  const t = i / 40;
  ovals([[615 + t * 150, 690 - Math.sin(t * 2.4) * 55, 30 - t * 8, 20 - t * 5, paint.gold]]);
}
ovals([
  [512, 420, 108, 98, paint.gold],
  [408, 445, 36, 82, paint.goldDeep],
  [616, 445, 36, 82, paint.goldDeep],
  [512, 478, 58, 42, paint.goldPale],
  [512, 452, 24, 16, paint.ink],
]);
outline(512, 478, 24, 13, 4, paint.ink);
boxes([[488, 462, 536, 480, paint.goldPale]]);
ovals([
  [462, 408, 13, 15, paint.ink],
  [562, 408, 13, 15, paint.ink],
  [466, 402, 4, 5, paint.white],
  [566, 402, 4, 5, paint.white],
  // One incriminating tuft parked on his head; he declines to notice it.
  [560, 322, 34, 20, paint.fluff],
  [532, 332, 24, 15, paint.fluffShade],
]);

// Hand-rolled PNG writer: CRC32 table, chunks, zlib-deflated scanlines.
const CRC_POLYNOMIAL = 0xedb88320;
const crcTable = new Int32Array(256);
for (let byte = 0; byte < 256; byte++) {
  let value = byte;
  for (let bit = 0; bit < 8; bit++) {
    value = value & 1 ? CRC_POLYNOMIAL ^ (value >>> 1) : value >>> 1;
  }
  crcTable[byte] = value;
}
function crcOf(buf: Buffer): number {
  let running = 0xffffffff;
  for (const byte of buf) {
    running = crcTable[(running ^ byte) & 0xff] ^ (running >>> 8);
  }
  return (running ^ 0xffffffff) >>> 0;
}
function makeChunk(type: string, data: Buffer): Buffer {
  const lengthField = Buffer.alloc(4);
  lengthField.writeUInt32BE(data.length);
  const typeAndData = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crcField = Buffer.alloc(4);
  crcField.writeUInt32BE(crcOf(typeAndData));
  return Buffer.concat([lengthField, typeAndData, crcField]);
}
function encodePng(): Buffer {
  const bytesPerRow = 1 + SIZE * 3;
  const scanlines = Buffer.alloc(SIZE * bytesPerRow);
  for (let row = 0; row < SIZE; row++) {
    scanlines[row * bytesPerRow] = 0;
    const source = Buffer.from(canvas.buffer, row * SIZE * 3, SIZE * 3);
    source.copy(scanlines, row * bytesPerRow + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(SIZE, 0);
  ihdr.writeUInt32BE(SIZE, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    signature,
    makeChunk("IHDR", ihdr),
    makeChunk("IDAT", deflateSync(scanlines, { level: 9 })),
    makeChunk("IEND", Buffer.alloc(0)),
  ]);
}
function checkPng(png: Buffer): void {
  if (png.length > MAX_PNG_BYTES) {
    throw new Error("PNG over the size cap: " + png.length);
  }
  if (png[0] !== 137 || png[1] !== 80 || png[2] !== 78 || png[3] !== 71) {
    throw new Error("encoded bytes do not start with the PNG signature");
  }
  if (png.length < 1000) throw new Error("PNG suspiciously small: " + png.length);
  // IHDR width/height sit at fixed offsets after signature+length+type.
  if (png.readUInt32BE(16) !== SIZE || png.readUInt32BE(20) !== SIZE) {
    throw new Error("IHDR dimensions are not " + SIZE + "x" + SIZE);
  }
}

const png = encodePng();
checkPng(png);
// Determinism guard: encoding the same canvas twice must agree.
if (!encodePng().equals(png)) throw new Error("PNG encoding is not deterministic");

const dest = process.env.OUTPUT_DIR ?? "/output";
fs.mkdirSync(dest, { recursive: true });
fs.writeFileSync(path.join(dest, "entry.png"), png);
console.log("wrote entry.png " + SIZE + "x" + SIZE + " " + png.length + " bytes");

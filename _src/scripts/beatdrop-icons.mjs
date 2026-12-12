// Draws beatdrop's icons. Four bars of an equaliser on a dark plate, which
// is the same mark as the inline SVG favicon in beatdrop/index.html.
//
//   node _src/scripts/beatdrop-icons.mjs
//
// Output is committed; this is here so the icons can be redrawn rather than
// re-traced by hand.
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'beatdrop');

const VOID = [0x0a, 0x06, 0x10];
const PANEL = [0x2a, 0x1a, 0x3a];
const BARS = [
  { c: [0xff, 0x2d, 0x87], h: 0.26 },   // hot
  { c: [0x19, 0xe3, 0xff], h: 0.62 },   // ice
  { c: [0xd7, 0xff, 0x32], h: 0.90 },   // acid
  { c: [0xff, 0xb4, 0x00], h: 0.44 }    // amber
];

function crc32(buf){
  let c, t = [];
  for (let n = 0; n < 256; n++){
    c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  let r = 0xffffffff;
  for (const b of buf) r = t[(r ^ b) & 0xff] ^ (r >>> 8);
  return (r ^ 0xffffffff) >>> 0;
}

function chunk(type, data){
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function png(size, px){
  const raw = Buffer.alloc(size * (size * 4 + 1));
  let o = 0;
  for (let y = 0; y < size; y++){
    raw[o++] = 0;                                  // filter: none
    for (let x = 0; x < size; x++){
      const p = px(x, y);
      raw[o++] = p[0]; raw[o++] = p[1]; raw[o++] = p[2]; raw[o++] = p[3] === undefined ? 255 : p[3];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;   // 8-bit RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

// `inset` shrinks the artwork for the maskable icon's safe zone; `round`
// corners the plate for the plain ones (iOS masks the touch icon itself).
function draw(size, { inset = 0, round = 0 } = {}){
  const s = size, m = s * inset;
  const plate = { x: m, y: m, w: s - 2*m, h: s - 2*m };
  const r = plate.w * round;

  const barW = plate.w * 0.138, gap = plate.w * 0.058;
  const totalW = BARS.length * barW + (BARS.length - 1) * gap;
  const x0 = plate.x + (plate.w - totalW) / 2;
  const baseY = plate.y + plate.h * 0.80;

  return png(s, (x, y) => {
    const inPlate = x >= plate.x && x < plate.x + plate.w && y >= plate.y && y < plate.y + plate.h;
    if (!inPlate) return [0, 0, 0, 0];

    if (r > 0){                                     // rounded corners
      const cx = Math.min(Math.max(x, plate.x + r), plate.x + plate.w - r);
      const cy = Math.min(Math.max(y, plate.y + r), plate.y + plate.h - r);
      const d = Math.hypot(x - cx, y - cy);
      if (d > r) return [0, 0, 0, 0];
    }

    // the plate, lit from the top left
    const t = ((x - plate.x) / plate.w + (y - plate.y) / plate.h) / 2;
    let px = mix(PANEL, VOID, Math.min(1, t * 1.25));

    for (let i = 0; i < BARS.length; i++){
      const bx = x0 + i * (barW + gap);
      const h = plate.h * 0.66 * BARS[i].h;
      if (x >= bx && x < bx + barW && y <= baseY && y > baseY - h){
        // a little vertical shade so the bars are not flat
        const f = (baseY - y) / h;
        px = mix(BARS[i].c, [255, 255, 255], f * 0.22);
      }
    }
    return px;
  });
}

const files = [
  ['icon-180.png', draw(180, { round: 0 })],                 // iOS masks this itself
  ['icon-192.png', draw(192, { round: 0.22 })],
  ['icon-512.png', draw(512, { round: 0.22 })],
  ['icon-maskable-512.png', draw(512, { inset: 0.10 })]      // full bleed, art in the safe zone
];

for (const [name, buf] of files){
  writeFileSync(join(OUT, name), buf);
  console.log(name, buf.length + ' bytes');
}

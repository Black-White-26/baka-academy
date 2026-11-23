// Generates the PWA icons (solid brand colour + pixel "B") with no image dependencies.
// Run automatically before build/dev so binary files never need to be committed.
import { deflateSync, crc32 } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const out = join(dirname(fileURLToPath(import.meta.url)), "..", "apps/web/public/icons");
mkdirSync(out, { recursive: true });

const BG = [0xc2, 0x41, 0x0c];
const FG = [0xff, 0xff, 0xff];
const GLYPH = ["11110", "10001", "10001", "11110", "10001", "10001", "11110"];

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body) >>> 0);
  return Buffer.concat([len, body, crc]);
}

function png(size, { rounded, opaque }) {
  const cell = Math.floor((size * 0.5) / 7);
  const gw = cell * 5;
  const gh = cell * 7;
  const x0 = Math.floor((size - gw) / 2);
  const y0 = Math.floor((size - gh) / 2);
  const radius = rounded ? size * 0.22 : 0;
  const rows = [];
  for (let y = 0; y < size; y++) {
    const row = Buffer.alloc(1 + size * 4); // filter byte 0 + RGBA
    for (let x = 0; x < size; x++) {
      let a = 255;
      if (radius > 0) {
        const cx = x < radius ? radius : x > size - 1 - radius ? size - 1 - radius : x;
        const cy = y < radius ? radius : y > size - 1 - radius ? size - 1 - radius : y;
        if ((x - cx) ** 2 + (y - cy) ** 2 > radius ** 2) a = 0;
      }
      const gx = Math.floor((x - x0) / cell);
      const gy = Math.floor((y - y0) / cell);
      const on = x >= x0 && y >= y0 && gx < 5 && gy < 7 && GLYPH[gy][gx] === "1";
      const c = on ? FG : BG;
      row.set([c[0], c[1], c[2], opaque ? 255 : a], 1 + x * 4);
    }
    rows.push(row);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr.set([8, 6, 0, 0, 0], 8); // 8-bit RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(Buffer.concat(rows), { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const files = {
  "icon-192.png": png(192, { rounded: true, opaque: false }),
  "icon-512.png": png(512, { rounded: true, opaque: false }),
  "icon-maskable-512.png": png(512, { rounded: false, opaque: true }),
  "apple-touch-icon.png": png(180, { rounded: false, opaque: true }),
};
for (const [name, data] of Object.entries(files)) writeFileSync(join(out, name), data);
console.log(`generated ${Object.keys(files).length} icons`);

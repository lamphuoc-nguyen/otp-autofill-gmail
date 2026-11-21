/**
 * Sinh icon PNG cho extension (16/32/48/128) không cần thư viện ngoài.
 * Vẽ bằng signed-distance field + supersampling rồi tự encode PNG (zlib).
 *
 * Chạy: node tools/gen-icons.mjs
 */
import zlib from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "extension", "icons");

/* ---------- PNG ---------- */
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([length, body, crc]);
}

function encodePng(width, height, rgba) {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    pngChunk("IEND", Buffer.alloc(0))
  ]);
}

/* ---------- Hình học ---------- */
const sdRoundRect = (x, y, rx, ry, w, h, r) => {
  const qx = Math.abs(x - (rx + w / 2)) - (w / 2 - r);
  const qy = Math.abs(y - (ry + h / 2)) - (h / 2 - r);
  const ax = Math.max(qx, 0);
  const ay = Math.max(qy, 0);
  return Math.hypot(ax, ay) + Math.min(Math.max(qx, qy), 0) - r;
};

const sdCircle = (x, y, cx, cy, r) => Math.hypot(x - cx, y - cy) - r;

const sdSegment = (x, y, ax, ay, bx, by, r) => {
  const vx = bx - ax;
  const vy = by - ay;
  const wx = x - ax;
  const wy = y - ay;
  const len2 = vx * vx + vy * vy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, (wx * vx + wy * vy) / len2));
  return Math.hypot(wx - vx * t, wy - vy * t) - r;
};

const BG_TOP = [59, 130, 246];    // #3b82f6
const BG_BOTTOM = [29, 64, 175];  // #1d40af
const KEY = [255, 255, 255];

function insideKey(x, y) {
  const ring = sdCircle(x, y, 0.32, 0.68, 0.145) < 0 && sdCircle(x, y, 0.32, 0.68, 0.072) > 0;
  const stem = sdSegment(x, y, 0.415, 0.585, 0.755, 0.245, 0.052) < 0;
  const toothA = sdSegment(x, y, 0.6, 0.4, 0.665, 0.465, 0.038) < 0;
  const toothB = sdSegment(x, y, 0.705, 0.295, 0.757, 0.347, 0.038) < 0;
  return ring || stem || toothA || toothB;
}

function render(size) {
  const SS = 4; // supersampling 4x4
  const rgba = Buffer.alloc(size * size * 4);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let covered = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const x = (px + (sx + 0.5) / SS) / size;
          const y = (py + (sy + 0.5) / SS) / size;
          if (sdRoundRect(x, y, 0, 0, 1, 1, 0.22) >= 0) continue;
          covered++;
          if (insideKey(x, y)) {
            r += KEY[0];
            g += KEY[1];
            b += KEY[2];
          } else {
            r += BG_TOP[0] + (BG_BOTTOM[0] - BG_TOP[0]) * y;
            g += BG_TOP[1] + (BG_BOTTOM[1] - BG_TOP[1]) * y;
            b += BG_TOP[2] + (BG_BOTTOM[2] - BG_TOP[2]) * y;
          }
        }
      }
      const i = (py * size + px) * 4;
      if (covered === 0) continue;
      rgba[i] = Math.round(r / covered);
      rgba[i + 1] = Math.round(g / covered);
      rgba[i + 2] = Math.round(b / covered);
      rgba[i + 3] = Math.round((covered / (SS * SS)) * 255);
    }
  }
  return encodePng(size, size, rgba);
}

mkdirSync(outDir, { recursive: true });
for (const size of [16, 32, 48, 128]) {
  const file = path.join(outDir, `icon${size}.png`);
  writeFileSync(file, render(size));
  console.log("wrote", path.relative(root, file));
}

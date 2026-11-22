/**
 * Bộ vẽ icon dùng chung (không cần thư viện ngoài).
 *
 *   renderIconRgba(size) -> Buffer RGBA của ô vuông bo góc, nền gradient xanh, hình chìa khóa trắng.
 *   renderIcon(size)     -> PNG của icon vuông.
 *   renderPromo(w, h)    -> PNG ảnh promo (nền gradient + icon ở giữa).
 */
import zlib from "node:zlib";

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

export function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export function pngChunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([length, body, crc]);
}

export function encodePng(width, height, rgba) {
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

export const BG_TOP = [59, 130, 246];    // #3b82f6
export const BG_BOTTOM = [29, 64, 175];  // #1d40af
const KEY = [255, 255, 255];

function insideKey(x, y) {
  const ring = sdCircle(x, y, 0.32, 0.68, 0.145) < 0 && sdCircle(x, y, 0.32, 0.68, 0.072) > 0;
  const stem = sdSegment(x, y, 0.415, 0.585, 0.755, 0.245, 0.052) < 0;
  const toothA = sdSegment(x, y, 0.6, 0.4, 0.665, 0.465, 0.038) < 0;
  const toothB = sdSegment(x, y, 0.705, 0.295, 0.757, 0.347, 0.038) < 0;
  return ring || stem || toothA || toothB;
}

/** Ô vuông bo góc, nền gradient xanh, chìa khóa trắng. Nền ngoài bo góc trong suốt. */
export function renderIconRgba(size) {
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
  return rgba;
}

export function renderIcon(size) {
  return encodePng(size, size, renderIconRgba(size));
}

/** Ảnh promo: nền gradient full-bleed + icon vuông ở giữa. */
export function renderPromo(width, height) {
  const rgba = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) {
    const t = y / (height - 1);
    const r = Math.round(BG_TOP[0] + (BG_BOTTOM[0] - BG_TOP[0]) * t);
    const g = Math.round(BG_TOP[1] + (BG_BOTTOM[1] - BG_TOP[1]) * t);
    const b = Math.round(BG_TOP[2] + (BG_BOTTOM[2] - BG_TOP[2]) * t);
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      rgba[i] = r;
      rgba[i + 1] = g;
      rgba[i + 2] = b;
      rgba[i + 3] = 255;
    }
  }

  // Icon bo góc, chiếm ~62% chiều cao, đặt giữa.
  const tile = Math.round(height * 0.62);
  const tileRgba = renderIconRgba(tile);
  const ox = Math.round((width - tile) / 2);
  const oy = Math.round((height - tile) / 2);

  for (let y = 0; y < tile; y++) {
    for (let x = 0; x < tile; x++) {
      const si = (y * tile + x) * 4;
      const alpha = tileRgba[si + 3] / 255;
      if (alpha === 0) continue;
      const di = ((y + oy) * width + (x + ox)) * 4;
      rgba[di] = Math.round(tileRgba[si] * alpha + rgba[di] * (1 - alpha));
      rgba[di + 1] = Math.round(tileRgba[si + 1] * alpha + rgba[di + 1] * (1 - alpha));
      rgba[di + 2] = Math.round(tileRgba[si + 2] * alpha + rgba[di + 2] * (1 - alpha));
    }
  }

  return encodePng(width, height, rgba);
}

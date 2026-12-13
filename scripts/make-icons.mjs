// Genera los iconos PNG de la PWA por código (sin dependencias).
// Uso: node scripts/make-icons.mjs
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = buf => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const c = Buffer.alloc(4);
  c.writeUInt32BE(crc(td));
  return Buffer.concat([len, td, c]);
}
function png(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Escena del icono en coordenadas 0..1: cielo de atardecer, salina y un cristal ámbar.
function sample(u, v, scale) {
  // cristal (rombo alargado) centrado, escalado para zona segura maskable
  const cx = 0.5,
    cy = 0.5;
  const x = (u - cx) / scale,
    y = (v - cy) / scale;
  const inCrystal = Math.abs(x) / 0.2 + Math.abs(y + 0.02) / 0.36 <= 1;
  if (inCrystal) {
    const left = x < 0;
    const top = y < -0.02;
    let c = left ? [255, 196, 120] : [230, 128, 60];
    if (top) c = mix(c, [255, 240, 210], 0.35);
    // arista central brillante
    if (Math.abs(x) < 0.008) c = [255, 248, 230];
    return c;
  }
  const horizon = 0.66;
  if (v < horizon) {
    const t = v / horizon;
    let c = t < 0.6 ? mix([44, 26, 66], [158, 96, 132], t / 0.6) : mix([158, 96, 132], [250, 178, 148], (t - 0.6) / 0.4);
    // sol bajo
    const d = Math.hypot(u - 0.72, v - 0.6);
    if (d < 0.07) c = mix(c, [255, 224, 180], clamp((0.07 - d) / 0.02, 0, 1));
    return c;
  }
  const t = (v - horizon) / (1 - horizon);
  let c = mix([236, 220, 214], [200, 170, 176], t);
  // líneas de piscinas de evaporación
  if (Math.abs(((u - 0.5) / (0.2 + t)) % 0.25) < 0.012) c = mix(c, [216, 142, 160], 0.6);
  return c;
}

function render(size, scale, rounded) {
  const ss = 3,
    buf = Buffer.alloc(size * size * 4);
  const r = size * 0.18;
  for (let py = 0; py < size; py++)
    for (let px = 0; px < size; px++) {
      let acc = [0, 0, 0],
        a = 0;
      for (let sy = 0; sy < ss; sy++)
        for (let sx = 0; sx < ss; sx++) {
          const fx = px + (sx + 0.5) / ss,
            fy = py + (sy + 0.5) / ss;
          if (rounded) {
            const qx = Math.max(r - fx, fx - (size - r), 0),
              qy = Math.max(r - fy, fy - (size - r), 0);
            if (qx * qx + qy * qy > r * r) continue;
          }
          const c = sample(fx / size, fy / size, scale);
          acc = acc.map((v, i) => v + c[i]);
          a++;
        }
      const i = (py * size + px) * 4;
      const n = ss * ss;
      if (a) {
        buf[i] = acc[0] / a;
        buf[i + 1] = acc[1] / a;
        buf[i + 2] = acc[2] / a;
      }
      buf[i + 3] = Math.round((a / n) * 255);
    }
  return png(size, size, buf);
}

writeFileSync('public/icons/icon-192.png', render(192, 1, true));
writeFileSync('public/icons/icon-512.png', render(512, 1, true));
writeFileSync('public/icons/icon-maskable-512.png', render(512, 0.72, false));
writeFileSync('public/icons/apple-touch-icon.png', render(180, 0.9, false));
console.log('Iconos generados en public/icons');

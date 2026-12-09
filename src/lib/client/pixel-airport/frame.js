// Pixel buffer, colors, font and small helpers.

/** Converts "#rrggbb" to a packed, opaque color for the pixel buffer. */
export function rgb(hex) {
  const v = parseInt(hex.slice(1), 16);
  return (0xff000000 | ((v & 255) << 16) | (v & 0xff00) | ((v >> 16) & 255)) >>> 0;
}

/** Mixes two packed colors. */
export function mix(a, b, t) {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const ar = a & 255, ag = (a >>> 8) & 255, ab = (a >>> 16) & 255;
  const r = (ar + ((b & 255) - ar) * t + 0.5) | 0;
  const g = (ag + (((b >>> 8) & 255) - ag) * t + 0.5) | 0;
  const bl = (ab + (((b >>> 16) & 255) - ab) * t + 0.5) | 0;
  return (0xff000000 | (bl << 16) | (g << 8) | r) >>> 0;
}

/** Marks a color as a light source: the lighting leaves it as it is. Mixing a color removes the mark. */
export const glow = (c) => ((c & 0xffffff) | 0xfe000000) >>> 0;

/** What a pixel is made of, for the lighting. */
export const OBJ = 0;
export const ARCH = 1;
export const EMIT = 2;

export const darken = (c, t) => mix(c, 0xff000000, t);
export const lighten = (c, t) => mix(c, 0xffffffff, t);

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
export const bayer = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];

export function rng(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const pick = (random, list) => list[Math.floor(random() * list.length)];
export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

// 3 × 5 pixel font.
const GLYPHS = {
  A: "010101111101101", B: "110101110101110", C: "011100100100011", D: "110101101101110",
  E: "111100110100111", F: "111100110100100", G: "011100101101011", H: "101101111101101",
  I: "111010010010111", J: "001001001101010", K: "101101110101101", L: "100100100100111",
  M: "101111111101101", N: "110101101101101", O: "010101101101010", P: "110101110100100",
  Q: "010101101110011", R: "110101110101101", S: "011100010001110", T: "111010010010010",
  U: "101101101101111", V: "101101101101010", W: "101101111111101", X: "101101010101101",
  Y: "101101010010010", Z: "111001010100111", 0: "111101101101111", 1: "010110010010111",
  2: "110001010100111", 3: "110001010001110", 4: "101101111001001", 5: "111100110001110",
  6: "011100111101111", 7: "111001010010010", 8: "111101111101111", 9: "111101111001110",
  "!": "010010010000010", "?": "110001010000010", "-": "000000111000000", ".": "000000000000010",
  ":": "000010000010000", "'": "010010000000000", "+": "000010111010000", " ": "000000000000000",
  "←": "001010111010001", "→": "100010111010100", "♥": "000101111111010",
};
export const FLAP = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
export const textWidth = (string) => [...string].length * 4 - 1;

/**
 * A pixel buffer. Drawing state:
 * `clip` limits drawing to a box, `fog` mixes every pixel toward `fogColor`,
 * `mirror` reflects pixels below a line and fades them, `alpha` blends them.
 * `tag` keeps what each pixel is made of: opaque pixels take `mat`, or EMIT for a `glow` color.
 */
export class Frame {
  constructor(w, h) {
    this.w = Math.max(1, w | 0);
    this.h = Math.max(1, h | 0);
    this.image = new ImageData(this.w, this.h);
    this.data = new Uint32Array(this.image.data.buffer);
    this.tag = new Uint8Array(this.w * this.h);
    this.mat = OBJ;
    this.clip = null;
    this.fog = 0;
    this.fogColor = 0;
    this.mirror = null;
    this.alpha = 1;
    // Drawing coordinates minus this origin give buffer coordinates.
    this.ox = 0;
    this.oy = 0;
  }

  px(x, y, c) {
    x = Math.floor(x) - this.ox;
    y = Math.floor(y) - this.oy;
    let a = this.alpha;
    if (this.mirror) {
      const m = this.mirror;
      y = 2 * m.axis + 1 - y;
      const d = y - m.axis;
      if (d < 1) return;
      a *= 1 - d / m.fade;
      if (a <= 0.01) return;
    }
    const k = this.clip;
    if (k) {
      if (x < k.x0 || x >= k.x1 || y < k.y0 || y >= k.y1) return;
    } else if (x < 0 || x >= this.w || y < 0 || y >= this.h) return;
    const lit = c >>> 24 === 0xfe;
    if (this.fog > 0) c = mix(c, this.fogColor, this.fog);
    const i = y * this.w + x;
    if (a < 1) this.data[i] = mix(this.data[i], c, a);
    else {
      this.data[i] = c | 0xff000000;
      this.tag[i] = lit ? EMIT : this.mat;
    }
  }

  /** Blends a color over the pixel already there. */
  blend(x, y, c, a) {
    const saved = this.alpha;
    this.alpha = saved * a;
    this.px(x, y, c);
    this.alpha = saved;
  }

  rect(x, y, w, h, c) {
    x = Math.floor(x);
    y = Math.floor(y);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c);
  }

  blendRect(x, y, w, h, c, a) {
    const saved = this.alpha;
    this.alpha = saved * a;
    this.rect(x, y, w, h, c);
    this.alpha = saved;
  }

  /** Writes a color with its own opacity, for layers that are drawn over others later. */
  tint(x, y, c, a) {
    x -= this.ox;
    y -= this.oy;
    if (x < 0 || x >= this.w || y < 0 || y >= this.h) return;
    this.data[y * this.w + x] = ((c & 0xffffff) | (Math.round(a * 255) << 24)) >>> 0;
    this.tag[y * this.w + x] = this.mat;
  }

  text(x, y, string, c) {
    let cx = Math.floor(x);
    y = Math.floor(y);
    for (const char of string) {
      const glyph = GLYPHS[char] ?? GLYPHS[" "];
      for (let i = 0; i < 15; i++) if (glyph[i] === "1") this.px(cx + (i % 3), y + Math.floor(i / 3), c);
      cx += 4;
    }
  }

  /** Draws rows of characters. `map` gives each character a color; others are empty. */
  sprite(x, y, rows, map, flip = false, width = 0) {
    x = Math.round(x);
    y = Math.round(y);
    const w = width || Math.max(...rows.map((r) => r.length));
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      for (let c = 0; c < row.length; c++) {
        const color = map[row[c]];
        if (color) this.px(x + (flip ? w - 1 - c : c), y + r, color);
      }
    }
  }

  line(x0, y0, x1, y1, c) {
    plot(Math.round(x0), Math.round(y0), Math.round(x1), Math.round(y1), (x, y) => this.px(x, y, c));
  }

  /** Fills a polygon given as a list of [x, y] points. */
  poly(points, c) {
    let y0 = Infinity;
    let y1 = -Infinity;
    for (const [, y] of points) {
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
    for (let y = Math.ceil(y0); y <= Math.floor(y1); y++) {
      const xs = [];
      for (let i = 0; i < points.length; i++) {
        const [ax, ay] = points[i];
        const [bx, by] = points[(i + 1) % points.length];
        if ((ay <= y && by > y) || (by <= y && ay > y)) xs.push(ax + ((y - ay) / (by - ay)) * (bx - ax));
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]); x <= Math.round(xs[i + 1]); x++) this.px(x, y, c);
    }
  }

  /** Fills an ellipse. `color` is a color or a function of the pixel. */
  ellipse(cx, cy, rx, ry, color) {
    const paint = typeof color === "function" ? color : () => color;
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const d = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2;
        if (d <= 1) {
          const c = paint(x, y, d);
          if (c) this.px(x, y, c);
        }
      }
  }

  /** Copies another frame onto this one. Transparent pixels are skipped and partly transparent ones blend. */
  draw(src, dx, dy, c0 = 0, c1 = src.w) {
    dx = Math.round(dx);
    dy = Math.round(dy);
    const k = this.clip ?? { x0: 0, y0: 0, x1: this.w, y1: this.h };
    const x0 = Math.max(k.x0, dx + c0), x1 = Math.min(k.x1, dx + c1);
    const y0 = Math.max(k.y0, dy), y1 = Math.min(k.y1, dy + src.h);
    const s = src.data, d = this.data, st = src.tag, dt = this.tag;
    for (let y = y0; y < y1; y++) {
      let si = (y - dy) * src.w + (x0 - dx);
      let di = y * this.w + x0;
      for (let x = x0; x < x1; x++, si++, di++) {
        const c = s[si];
        const a = c >>> 24;
        if (a === 255) {
          d[di] = c;
          dt[di] = st[si];
        } else if (a) d[di] = mix(d[di], (c | 0xff000000) >>> 0, a / 255);
      }
    }
  }
}

/** Calls `put` for each pixel of a line. */
export function plot(x0, y0, x1, y1, put) {
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    put(x0, y0);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x0 += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y0 += sy;
    }
  }
}

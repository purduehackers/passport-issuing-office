// Everything beyond the window: the sky, the skyline and the runway far away, and the apron right
// outside with the plane at the gate, its jet bridge and the ground crew.

import { Frame, bayer, mix, lighten, rng, pick, glow, OBJ, ARCH, EMIT } from "./frame.js";
import { C, SKY, BAGS } from "./palette.js";
import { drawTinyWorker } from "./people.js";

// A plane seen from the side, far away on the runway.
const PLANE = [
  "tt",
  "ttt",
  "tgtt",
  "ttttccccccccccccccccccccccc",
  ".tccwcwcwcwcwcwcwcwcwcwccckk",
  "..cccccccccccccccccccccccccccc",
  "...ssssssssssssssssssssssssss",
  "....bbbbbbbbbbbbbbbbbbbbbbb",
  "..........nnnnnnnnn",
  "...........eeee",
];
const PLANE_MAP = {
  t: C.tail, g: C.glider, c: C.fuselage, w: glow(C.planeWindow), k: C.cockpit,
  s: C.fuselageShade, b: C.belly, n: C.wing, e: C.engine,
};

const smooth = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Where things are in the sky: skyline, windows, stars, clouds. `paintSky` draws it for a time of day. */
export function buildSky(L, seed) {
  const { horizon, ceil, pad } = L;
  const width = L.W + pad * 2;
  const band = horizon - ceil;
  const r = rng(seed * 31 + 1);
  const twinkles = [];
  const stars = [];
  const faint = [];
  const buildings = [];
  const windows = [];
  const moon = [Math.round(width * 0.14), Math.round(ceil + band * 0.22)];

  let x = 0;
  while (x < width) {
    const w = 5 + Math.floor(r() * 12);
    const tall = r() < 0.18;
    const h = Math.round((tall ? 14 + r() * 16 : 3 + r() * 11) * Math.min(1, band / 90));
    const y0 = horizon - h;
    buildings.push([x, y0, w, h, tall && h > 16]);
    for (let wy = y0 + 2; wy < horizon - 1; wy += 2)
      for (let wx = x + 1; wx < x + w - 1; wx += 2) {
        const v = r();
        // Each window goes dark at its own moment of the sunrise.
        if (v < 0.22) windows.push({ x: wx, y: wy, color: v < 0.05 ? C.windowWarm : mix(C.windowLit, C.skyline, 0.35 + r() * 0.3), off: 0.15 + r() * 0.45 });
        else if (v < 0.24) twinkles.push({ x: wx, y: wy, phase: r() * 10, speed: 0.2 + r() * 0.5 });
      }
    if (tall && h > 16) twinkles.push({ x: x + (w >> 1), y: y0 - 4, phase: r() * 6, speed: 1.4, beacon: true });
    x += w + (r() < 0.3 ? 1 + Math.floor(r() * 4) : 0);
  }
  const tower = [Math.round(width * 0.3), Math.round(horizon - band * 0.42)];
  twinkles.push({ x: tower[0] + 1, y: tower[1] - 2, phase: 0, speed: 1, beacon: true, color: C.navGreen });

  const count = Math.round((width * band) / 70);
  for (let i = 0; i < count; i++) {
    const sy = ceil + Math.floor(r() * r() * (band - 14));
    const sx = Math.floor(r() * width);
    if (Math.hypot(sx - moon[0], sy - moon[1]) < 12) continue;
    if (r() >= 0.12) faint.push([sx, sy, r() < 0.5 ? C.starDim : C.starFaint]);
    else stars.push({ x: sx, y: sy, phase: r() * 6.28, speed: 0.8 + r() * 2 });
  }
  const clouds = [];
  for (let i = 0; i < Math.round(width / 55); i++) {
    const puffs = Array.from({ length: 2 + Math.floor(r() * 3) }, (_, k) => [k * 7 - 7 + r() * 4, r() * 2 - 1, 4 + r() * 5]);
    clouds.push({ x: (i + r() * 0.6) * 55, y: ceil + 6 + r() * band * 0.45, speed: 0.6 + r() * 0.8, puffs });
  }
  const birds = Array.from({ length: 4 }, (_, i) => ({ x: r() * width, y: ceil + 8 + r() * band * 0.5, speed: 5 + r() * 3, phase: i * 1.7 }));
  return { width, frame: new Frame(width, L.faceTop), t: -1, buildings, windows, faint, stars, twinkles, clouds, birds, moon, tower };
}

/** The color stops of the sky for the time of day `t`. */
function skyStops(t) {
  const [from, to, k] = t < 0.5 ? [SKY.night, SKY.dawn, t * 2] : [SKY.dawn, SKY.day, t * 2 - 1];
  return from.map(([at, c], i) => [at, mix(c, to[i][1], k)]);
}

/** Paints the sky and the ground out to the runway for the time of day `t`, from 0 (night) to 1 (day). */
export function paintSky(sky, L, t) {
  if (sky.t === t) return sky.frame;
  sky.t = t;
  const s = sky.frame;
  const { horizon, ceil } = L;
  const { width } = sky;
  const stops = skyStops(t);
  const night = 1 - smooth(0.1, 0.55, t);
  s.mat = EMIT;
  for (let y = 0; y < horizon; y++) {
    const f = Math.max(0, (y - ceil) / (horizon - ceil));
    let i = 0;
    while (i < stops.length - 2 && f > stops[i + 1][0]) i++;
    const k = (f - stops[i][0]) / (stops[i + 1][0] - stops[i][0]);
    for (let x = 0; x < width; x++) s.px(x, y, bayer(x, y) < k ? stops[i + 1][1] : stops[i][1]);
  }
  if (night > 0) for (const [x, y, c] of sky.faint) s.blend(x, y, c, night);

  const disc = (cx, cy, radius, core, halo, strength) => {
    for (let y = -radius * 2; y <= radius * 2; y++)
      for (let x = -radius * 2; x <= radius * 2; x++) {
        const d = Math.hypot(x, y);
        const px = Math.round(cx + x);
        const py = Math.round(cy + y);
        if (py >= horizon) continue;
        if (d <= radius) s.blend(px, py, core(x, y), strength);
        else if (d < radius * 2 && bayer(px, py) < ((radius * 2 - d) / (radius * 2.6)) * strength) s.px(px, py, halo);
      }
  };
  // The moon sets and the sun comes up from behind the skyline.
  const [mx, my] = sky.moon;
  const moonY = my + smooth(0, 0.6, t) * (horizon - my + 8);
  if (night > 0.02) disc(mx, moonY, 5, (x, y) => (Math.hypot(x + 2, y - 1) < 4.2 ? C.moonShade : C.moon), C.moonHalo, night);
  const rise = smooth(0.15, 1, t);
  if (rise > 0) {
    const sunY = horizon + 8 - rise * ((horizon - ceil) * 0.75 + 8);
    disc(width * 0.78, sunY, 5, () => mix(C.sunLow, C.sun, rise), mix(C.sunLow, C.sunHalo, rise), 1);
  }

  // Skyline, tower and ground take the outdoor light.
  s.mat = ARCH;
  for (const [x, y0, w, h, mast] of sky.buildings) {
    s.rect(x, y0, w, h, C.skyline);
    s.rect(x, y0, w, 1, C.skylineEdge);
    if (mast) s.rect(x + (w >> 1), y0 - 3, 1, 3, C.skylineEdge);
  }
  for (const w of sky.windows) if (t < w.off) s.px(w.x, w.y, glow(w.color));
  const [tx, tTop] = sky.tower;
  s.rect(tx, tTop + 8, 4, horizon - tTop - 8, C.skyline);
  s.rect(tx - 3, tTop + 3, 10, 5, C.skylineEdge);
  s.rect(tx - 2, tTop + 4, 8, 2, night > 0.5 ? glow(C.glass) : C.glass);
  s.rect(tx - 3, tTop + 2, 10, 1, C.skyline);
  s.rect(tx + 1, tTop - 1, 2, 3, C.skyline);
  // Ground out to the runway, then the apron, a bit lighter toward us.
  for (let y = horizon; y < L.faceTop; y++)
    for (let x = 0; x < width; x++) s.px(x, y, bayer(x, y) < (y - horizon) / (L.faceTop - horizon) ? C.apron : C.ground);
  s.rect(0, L.runway, width, 3, C.runway);
  for (let x = 0; x < width; x += 8) s.rect(x, L.runway + 1, 4, 1, C.runwayMark);
  s.mat = OBJ;
  return s;
}

/** Clouds drifting by and birds, over the painted sky, by day. */
export function drawSkyLife(f, sky, L, t, time, shift) {
  const show = smooth(0.35, 1, t);
  if (show <= 0) return;
  const { width } = sky;
  const wrap = (x) => (((x % (width + 40)) + width + 40) % (width + 40)) - 20;
  for (const c of sky.clouds) {
    const cx = wrap(c.x + time * c.speed) + shift;
    for (const [px, py, r] of c.puffs)
      for (let y = -r; y <= r * 0.6; y++)
        for (let x = -r * 1.5; x <= r * 1.5; x++) {
          if ((x / (r * 1.5)) ** 2 + (y / r) ** 2 > 1) continue;
          const yy = Math.round(c.y + py + y);
          if (yy < L.ceil || yy >= L.horizon - 2) continue;
          f.blend(Math.round(cx + px + x), yy, y > r * 0.2 ? C.cloudShade : C.cloud, show * 0.95);
        }
  }
  for (const b of sky.birds) {
    const bx = Math.round(wrap(b.x + time * b.speed) + shift);
    const by = Math.round(b.y + Math.sin(time * 0.7 + b.phase) * 2);
    const up = Math.floor(time * 5 + b.phase) % 2;
    f.blend(bx, by, C.ink, show);
    f.blend(bx - 1, by - up, C.ink, show);
    f.blend(bx + 1, by - up, C.ink, show);
  }
}

// ---------------------------------------------------------------------------
// Apron

/** The plane at the gate seen from the side, nose to the right, with its jet bridge and a truck. */
export function buildApron(L) {
  const { W, H } = L;
  const s = new Frame(W, H);
  const ground = L.faceTop - 4;
  const nose = L.control.door - 34;
  const length = Math.min(230, Math.round(W * 0.5));
  const tail = nose - length;
  const cy = ground - 9;

  // Guide line and blue edge lights on the apron.
  s.mat = ARCH;
  for (let x = L.glass[0]; x < L.glass[1]; x++) if (x % 4 < 2) s.px(x, ground + 1, C.apronLine);
  const lights = [];
  for (let x = L.glass[0] + 4; x < L.glass[1]; x += 14) lights.push({ x, y: L.runway + 7, phase: x * 0.3 });

  s.mat = OBJ;
  // Tail fin with the glider.
  const finBase = cy - 9;
  const finH = 17;
  for (let k = 0; k <= finH; k++) {
    const t = k / finH;
    const left = tail + 1 + Math.round(t * 7);
    const right = tail + 26 - Math.round(t * 15);
    s.rect(left, finBase - k, right - left, 1, k === finH ? C.tailTip : C.tail);
  }
  s.rect(tail + 11, finBase - 12, 2, 4, C.glider);
  s.rect(tail + 13, finBase - 10, 2, 4, C.glider);
  s.rect(tail + 9, finBase - 8, 2, 2, C.glider);

  // Fuselage.
  for (let x = Math.max(0, tail); x <= nose; x++) {
    const d = nose - x;
    const e = x - tail;
    let up = 10;
    let down = 10;
    if (d < 16) up = down = Math.round(10 * Math.sqrt(1 - ((16 - d) / 16) ** 2));
    if (e < 34) down = Math.max(2, 10 - Math.round(((34 - e) / 34) * 8));
    if (e < 8) up = Math.max(3, up - Math.round(((8 - e) / 8) * 4));
    for (let y = cy - up; y <= cy + down; y++) {
      let color = y > cy + 5 ? C.belly : y > cy + 2 ? C.fuselageShade : C.fuselage;
      if (y === cy - up) color = C.fuselageTop;
      s.px(x, y, color);
    }
    if (d > 6 && e > 6) {
      if (cy + 1 <= cy + down) s.px(x, cy + 1, C.tail);
      if (cy + 2 <= cy + down) s.px(x, cy + 2, C.tail);
      if (cy + 3 <= cy + down) s.px(x, cy + 3, C.glider);
    }
    if (d > 28 && e > 36 && (d - 28) % 3 === 0) s.px(x, cy - 3, glow(C.planeWindow));
  }
  s.rect(Math.max(0, tail), cy - 3, 16, 2, C.wing);
  s.rect(Math.max(0, tail), cy - 3, 16, 1, C.wingLight);
  s.rect(nose - 9, cy - 6, 2, 1, C.cockpit);
  s.rect(nose - 6, cy - 6, 3, 2, C.cockpit);
  s.px(nose - 5, cy - 6, C.cockpitGlint);
  s.rect(nose - 24, cy - 8, 1, 12, C.fuselageShade);
  s.rect(nose - 19, cy - 8, 1, 12, C.fuselageShade);

  // Wing, engine and landing gear.
  const mid = tail + Math.round(length * 0.52);
  s.rect(mid - 34, cy + 5, 54, 2, C.wing);
  s.rect(mid - 34, cy + 5, 54, 1, C.wingLight);
  for (let y = 0; y < 7; y++) {
    const inset = y === 0 || y === 6 ? 2 : y === 1 || y === 5 ? 1 : 0;
    s.rect(mid - 12 + inset, cy + 7 + y, 20 - inset * 2, 1, y < 2 ? C.engineLip : C.engine);
  }
  s.rect(mid + 6, cy + 8, 2, 5, C.engineDark);
  s.rect(mid - 2, cy + 14, 1, ground - cy - 16, C.gear);
  s.rect(mid - 4, ground - 2, 5, 3, C.tire);
  s.rect(nose - 11, cy + 9, 1, ground - cy - 11, C.gear);
  s.rect(nose - 12, ground - 1, 3, 2, C.tire);

  // A fuel truck under the wing.
  const tx = mid + 24;
  s.rect(tx, ground - 6, 14, 5, C.white);
  s.rect(tx, ground - 6, 14, 1, lighten(C.white, 0.2));
  s.rect(tx + 1, ground - 4, 12, 1, C.navRed);
  s.rect(tx + 14, ground - 7, 5, 6, C.hazard);
  s.rect(tx + 15, ground - 6, 3, 2, C.glass);
  s.rect(tx + 2, ground - 1, 2, 1, C.tire);
  s.rect(tx + 15, ground - 1, 2, 1, C.tire);

  // The jet bridge from the gate door in the window to the door behind the cockpit.
  const bridgeY = cy - 8;
  const left = nose - 26;
  const right = L.control.door;
  s.rect(left, bridgeY, right - left, 11, C.bridge);
  s.rect(left, bridgeY, right - left, 1, C.bridgeTop);
  s.rect(left, bridgeY + 10, right - left, 1, C.bridgeDark);
  s.rect(left + 1, bridgeY + 3, right - left - 2, 4, C.bridgeInside);
  const win = [];
  for (let x = right - 2; x > left + 1; x--) {
    if ((x - left) % 5 !== 0) s.rect(x, bridgeY + 3, 1, 4, glow(mix(C.bridgeLight, C.bridgeInside, 0.45)));
    win.push([x, bridgeY + 3]);
  }
  for (let i = 0; i < 4; i++) s.rect(left + i * 2, bridgeY - 1, 1, 13, i % 2 ? C.bridge : C.bridgeDark);
  const col = right - Math.max(6, Math.round((right - left) * 0.35));
  s.rect(col, bridgeY + 11, 2, ground - bridgeY - 11, C.bridgeDark);
  s.rect(col - 2, ground - 2, 6, 3, C.tire);
  return { frame: s, bridge: win, lights, plane: { nose, tail, mid, cy, ground } };
}

// ---------------------------------------------------------------------------
// Runway traffic far away.

export function createTraffic(s) {
  let planes = [];
  let timer = 2;
  const span = () => s.W + s.L.pad * 2;

  return {
    reset() {
      planes = [];
      timer = 2;
    },
    update(dt) {
      const r = s.random;
      const ground = s.L.runway - 9;
      timer -= dt;
      if (timer <= 0) {
        if (r() < 0.5) planes.push({ kind: "takeoff", x: -40, y: ground, speed: 6, climb: 0 });
        else planes.push({ kind: "landing", x: span() + 10, y: s.L.ceil + 4 + r() * 10, speed: 30, climb: 0 });
        timer = 7 + r() * 7;
      }
      const w = span();
      for (const p of planes) {
        if (p.kind === "takeoff") {
          p.speed = Math.min(42, p.speed + dt * 9);
          p.x += p.speed * dt;
          if (p.x > w * 0.4) p.climb = Math.min(0.3, p.climb + dt * 0.12);
          p.y -= p.climb * p.speed * dt;
        } else {
          p.x -= p.speed * dt;
          const remaining = Math.max(1, p.x - w * 0.3);
          if (p.y < ground) p.y = Math.min(ground, p.y + ((ground - p.y) / remaining) * p.speed * dt * 1.2);
          else p.speed = Math.max(6, p.speed - dt * 8);
          p.climb = p.y < ground - 1 ? -0.12 : 0;
        }
      }
      planes = planes.filter((p) => p.x > -60 && p.x < w + 60 && p.y > -20);
    },
    /** Far planes, behind the apron layer. */
    drawFar(f, ox) {
      const time = s.time;
      for (const p of planes) {
        const x = Math.round(p.x) + ox;
        const y = Math.round(p.y);
        const flip = p.kind === "landing";
        const slope = p.climb;
        const width = 30;
        for (let r = 0; r < PLANE.length; r++) {
          const row = PLANE[r];
          for (let c = 0; c < row.length; c++) {
            const color = PLANE_MAP[row[c]];
            if (!color) continue;
            const cx = flip ? width - 1 - c : c;
            const lift = Math.round((flip ? width - 1 - cx : cx) * slope);
            f.px(x + cx, y + r - lift, color);
          }
        }
        if (Math.floor(time * 2 + p.x * 0.01) % 2 === 0) f.px(x + 14, y + 2 - Math.round(14 * slope), glow(C.navRed));
        if (Math.floor(time * 3) % 3 === 0) f.px(flip ? x + width - 1 : x, y + 1, glow(C.strobe));
      }
    },
  };
}

// ---------------------------------------------------------------------------
// Ground crew: bags from check-in ride out on a cart, and a tug takes them to the plane.

export function createApron(s) {
  const tug = { x: 0, state: "home", wait: 0, bags: [] };
  let flying = [];

  const home = () => s.L.checkin.x0;
  const hold = () => s.apron.plane.mid + 14;

  return {
    reset() {
      tug.x = home();
      tug.state = "home";
      tug.wait = 0;
      tug.bags = [pick(s.random, BAGS)];
      flying = [];
    },
    /** A checked bag comes out to the cart. */
    bag(color) {
      if (tug.state === "home" && tug.bags.length < 4) tug.bags.push(color);
    },
    update(dt) {
      if (tug.wait > 0) tug.wait -= dt;
      else if (tug.state === "home" && tug.bags.length >= 4) tug.state = "out";
      else if (tug.state === "out") {
        tug.x += 14 * dt;
        if (tug.x >= hold()) {
          tug.x = hold();
          tug.state = "unload";
        }
      } else if (tug.state === "unload") {
        if (tug.bags.length) {
          const color = tug.bags.pop();
          flying.push({ x: tug.x - 12 - (tug.bags.length >> 1) * 9, y: s.apron.plane.ground - 6, color, t: 0 });
          tug.wait = 0.6;
        } else {
          tug.state = "back";
          tug.wait = 1;
        }
      } else if (tug.state === "back") {
        tug.x -= 14 * dt;
        if (tug.x <= home()) {
          tug.x = home();
          tug.state = "home";
        }
      }
      for (const b of flying) {
        b.t += dt;
        b.y -= 8 * dt;
      }
      flying = flying.filter((b) => b.t < 0.9);
    },
    draw(f) {
      const time = s.time;
      const { ground, nose, mid } = s.apron.plane;
      const tx = Math.round(tug.x);
      const by = ground;
      const front = tug.state !== "back";
      f.rect(tx, by - 4, 8, 4, C.hazard);
      f.rect(tx, by - 4, 8, 1, lighten(C.hazard, 0.4));
      f.rect(tx + (front ? 4 : 1), by - 7, 3, 3, C.ink);
      f.rect(tx + (front ? 5 : 2), by - 6, 1, 1, C.glass);
      if (Math.floor(time * 4) % 2) f.px(tx + (front ? 5 : 2), by - 8, glow(C.doorGlow));
      f.rect(tx + 1, by, 2, 1, C.tire);
      f.rect(tx + 5, by, 2, 1, C.tire);
      for (let i = 0; i < 2; i++) {
        const cx = front ? tx - 9 - i * 9 : tx + 10 + i * 9;
        f.rect(cx, by - 2, 8, 2, C.metalDark);
        const a = tug.bags[i * 2];
        const b = tug.bags[i * 2 + 1];
        if (a) f.rect(cx + 1, by - 6, 3, 4, a);
        if (b) f.rect(cx + 4, by - 5, 3, 3, b);
        f.rect(cx + 1, by, 1, 1, C.tire);
        f.rect(cx + 6, by, 1, 1, C.tire);
      }
      for (const b of flying) f.rect(b.x, b.y, 3, 2, b.color);
      drawTinyWorker(f, nose - 4, ground + 1, -1, Math.floor(time * 1.5) % 2 ? "up" : "down");
      drawTinyWorker(f, mid - 20, ground + 1, 1, null);
    },
  };
}

// Light over the scene. The day and the night each have a light map: how much red, green and blue
// light falls on each pixel. After drawing, each pixel is multiplied by the light at its place.
// Walls and floor take all of it, figures and furniture part of it, and lit things none.

import { OBJ, EMIT, clamp } from "./frame.js";
import { K } from "./layout.js";

const NIGHT_IN = [0.28, 0.21, 0.52];
const NIGHT_OUT = [0.27, 0.21, 0.5];
const DAY_IN = [0.95, 0.94, 0.93];
const SUN = [1, 0.93, 0.78];
/** Figures and furniture take this part of the light, so they stay clear at night. */
const SOFT = Math.round(0.45 * 256);

/**
 * @typedef {object} Lamp A light that is on at night.
 * @property {number} x
 * @property {number} y
 * @property {number} r                     Reach on the floor, in pixels.
 * @property {number[]} color             Red, green and blue.
 * @property {number} power
 */

/** Lamps that come from the layout of the hall. */
function roomLamps(L) {
  const warm = [1, 0.78, 0.5];
  const cool = [0.65, 0.75, 1];
  const mid = (a) => (a.x0 + a.x1) / 2;
  const { rows } = L;
  /** @type {Lamp[]} */
  return [
    { x: L.fountain.x, y: L.fountain.y - 2, r: 46, color: [0.35, 0.75, 0.95], power: 0.4 },
    { x: mid(L.checkin), y: rows.back + 6, r: 50, color: cool, power: 0.45 },
    { x: mid(L.control), y: rows.back + 10, r: 54, color: cool, power: 0.45 },
    { x: L.control.door, y: L.floorY + 4, r: 26, color: warm, power: 0.4 },
    { x: mid(L.cafe), y: rows.back + 6, r: 46, color: warm, power: 0.55 },
    { x: mid(L.shop), y: L.floorY + 4, r: 30, color: warm, power: 0.4 },
    { x: L.lounge.x, y: L.lounge.y - 6, r: 44, color: [0.3, 0.95, 0.85], power: 0.35 },
    { x: L.kids.x + 6, y: L.kids.y - 4, r: 34, color: [1, 0.55, 0.7], power: 0.3 },
  ];
}

/** The day and night light maps for a layout, with more `lamps` from the parts of the scene. */
export function buildLight(L, lamps = []) {
  const { W, H } = L;
  const day = new Float32Array(W * H * 3);
  const night = new Float32Array(W * H * 3);
  const inside = new Uint8Array(W * H);
  for (let x = 0; x < W; x++) {
    const b = L.baseF(x);
    const glass = x >= L.glass[0] && x <= L.glass[1];
    for (let y = 0; y < H; y++) {
      const i = y * W + x;
      const k = i * 3;
      if (glass && y >= L.ceil && y < b) {
        day.fill(1, k, k + 3);
        night.set(NIGHT_OUT, k);
        continue;
      }
      inside[i] = 1;
      night.set(NIGHT_IN, k);
      // By day, sun comes in through the window panes and falls on the floor in long patches, a bit to the left.
      let sun = 0;
      if (y > b) {
        const sx = Math.round(x + (y - b) * 0.5);
        if (sx >= L.glass[0] && sx <= L.glass[1] && (sx - L.glass[0]) % 44 >= 3) {
          const d = y - L.baseF(sx);
          if (d > 0 && d < 80) sun = 0.24 * (1 - d / 80);
        }
      }
      const front = clamp((y - L.fountain.y) / (H - L.fountain.y), 0, 1) * 0.06;
      for (let c = 0; c < 3; c++) day[k + c] = DAY_IN[c] + sun * SUN[c] - front;
    }
  }
  for (const lamp of [...roomLamps(L), ...lamps]) {
    // Light spreads over the floor, and further up the walls and things behind the lamp.
    const ry = lamp.r * K;
    const up = lamp.r * 0.8;
    for (let y = Math.max(0, Math.floor(lamp.y - up)); y <= Math.min(H - 1, Math.ceil(lamp.y + ry)); y++)
      for (let x = Math.max(0, Math.floor(lamp.x - lamp.r)); x <= Math.min(W - 1, Math.ceil(lamp.x + lamp.r)); x++) {
        const i = y * W + x;
        if (!inside[i]) continue;
        const d = Math.hypot((x + 0.5 - lamp.x) / lamp.r, (y + 0.5 - lamp.y) / (y < lamp.y ? up : ry));
        if (d >= 1) continue;
        const v = lamp.power * (1 - d) * (1 - d);
        for (let c = 0; c < 3; c++) night[i * 3 + c] += lamp.color[c] * v;
      }
  }
  return { day, night };
}

/** Lights a finished frame. `t` runs from 0 (night) to 1 (day); on the way the light turns warm, like at dawn. */
export function createLighting() {
  let maps = null;
  let light = null;
  let lastT = -1;

  function mixMaps(t) {
    const e = t * t * (3 - 2 * t);
    const dawn = Math.sin(Math.PI * e);
    const tint = [1 + 0.3 * dawn, 1 + 0.06 * dawn, 1 - 0.18 * dawn];
    const { day, night } = maps;
    for (let k = 0; k < light.length; k++) light[k] = Math.round((night[k] + (day[k] - night[k]) * e) * tint[k % 3] * 256);
    lastT = t;
  }

  return {
    /** Uses the light maps from `buildLight`. */
    set(next) {
      maps = next;
      light = new Int32Array(next.day.length);
      lastT = -1;
    },
    apply(f, t) {
      if (!maps || light.length !== f.data.length * 3) return;
      if (t !== lastT) mixMaps(t);
      const { data, tag } = f;
      for (let i = 0, k = 0; i < data.length; i++, k += 3) {
        const g = tag[i];
        if (g === EMIT) continue;
        let lr = light[k];
        let lg = light[k + 1];
        let lb = light[k + 2];
        if (g === OBJ) {
          lr = 256 + (((lr - 256) * SOFT) >> 8);
          lg = 256 + (((lg - 256) * SOFT) >> 8);
          lb = 256 + (((lb - 256) * SOFT) >> 8);
        }
        const c = data[i];
        let r = ((c & 255) * lr) >> 8;
        let gr = (((c >>> 8) & 255) * lg) >> 8;
        let b = (((c >>> 16) & 255) * lb) >> 8;
        if (r > 255) r = 255;
        if (gr > 255) gr = 255;
        if (b > 255) b = 255;
        data[i] = 0xff000000 | (b << 16) | (gr << 8) | r;
      }
    },
  };
}

// Furniture and small things that several parts of the hall use.

import { mix, darken, lighten } from "./frame.js";
import { C } from "./palette.js";

/** The yellow wet floor sign. */
export function drawWetSign(f, x, base) {
  x = Math.round(x);
  for (let r = 0; r < 8; r++) {
    const inset = Math.floor((7 - r) / 3);
    f.rect(x + inset, base - 8 + r, 7 - inset * 2, 1, r === 7 ? darken(C.hazard, 0.3) : C.hazard);
  }
  f.px(x + 3, base - 6, C.black);
  f.px(x + 3, base - 5, C.black);
  f.px(x + 3, base - 3, C.black);
  f.px(x, base, darken(C.hazard, 0.5));
  f.px(x + 6, base, darken(C.hazard, 0.5));
}

export function drawRoomba(f, r, time) {
  const x = Math.round(r.x);
  const y = Math.round(r.y);
  f.rect(x, y - 2, 6, 2, C.ink);
  f.rect(x + 1, y - 3, 4, 1, C.metalDark);
  f.px(x + (r.dir > 0 ? 4 : 1), y - 3, Math.floor(time * 3) % 2 ? C.navGreen : mix(C.navGreen, C.black, 0.6));
  f.rect(x, y - 1, 6, 1, darken(C.ink, 0.4));
}

/** A balloon on a string. `(x, y)` is the bottom of the string. */
export function drawBalloon(f, x, y, color, time, string = 8) {
  const sway = Math.round(Math.sin(time * 1.7 + x) * 1);
  const bx = Math.round(x) + sway;
  const by = Math.round(y) - string - 5;
  for (let i = 0; i <= string; i++) {
    const t = i / string;
    const wave = Math.round(Math.sin(i * 0.9 + time * 5) * 0.6 * t);
    f.px(Math.round(x + (bx + 1 - x) * t) + wave, Math.round(y) - i, C.metalDark);
  }
  f.rect(bx, by + 1, 3, 3, color);
  f.px(bx + 1, by, color);
  f.px(bx + 1, by + 4, darken(color, 0.3));
  f.px(bx, by + 1, lighten(color, 0.5));
}

/** A wooden bench facing us, `count` seats wide (9 pixels each). `base` is the floor under it. */
export function drawBench(f, x0, base, count) {
  const w = count * 9;
  f.blendRect(x0 - 1, base - 1, w + 2, 2, C.black, 0.2);
  for (const y of [base - 13, base - 10]) {
    f.rect(x0, y, w, 2, C.wood);
    f.rect(x0, y, w, 1, C.woodLight);
  }
  f.rect(x0 + 1, base - 13, 1, 8, C.metalDark);
  f.rect(x0 + w - 2, base - 13, 1, 8, C.metalDark);
  f.rect(x0 - 1, base - 6, w + 2, 2, C.woodLight);
  f.rect(x0 - 1, base - 4, w + 2, 1, C.woodDark);
  for (const x of [x0 + 1, x0 + w - 2]) f.rect(x, base - 3, 1, 3, C.metalDark);
}

/** A tree in a tall planter. `base` is the floor under the planter. */
export function drawPottedTree(f, x, base, seed) {
  x = Math.round(x);
  f.blendRect(x - 6, base - 1, 13, 2, C.black, 0.2);
  for (let r = 0; r < 8; r++) {
    const inset = r > 5 ? 1 : 0;
    f.rect(x - 5 + inset, base - 8 + r, 11 - inset * 2, 1, r === 0 ? C.stoneLight : r === 7 ? C.stoneDark : C.stone);
  }
  f.rect(x, base - 16, 1, 8, C.trunk);
  f.px(x - 1, base - 12, C.trunk);
  for (let dy = -11; dy <= 9; dy++)
    for (let dx = -10; dx <= 10; dx++) {
      const wob = Math.sin(dx * 1.3 + seed) * 1.5 + Math.cos(dy * 1.7 + seed * 2) * 1.2;
      if ((dx / 10) ** 2 + (dy / 10) ** 2 > 1 + wob * 0.06) continue;
      const lit = dx + dy < -4;
      const dark = dx + dy > 6 || dy > 6;
      const speck = (dx * 7 + dy * 13 + seed) % 9 === 0;
      f.px(x + dx, base - 25 + dy, speck ? C.leafLight : lit ? C.leafLight : dark ? C.leafDark : C.leaf);
    }
}

/** A desk seen from the front, `w` wide. `base` is the floor under its front. */
export function drawDesk(f, x0, base, w, side = C.counter, top = C.counterTop) {
  f.blendRect(x0 - 1, base - 1, w + 2, 2, C.black, 0.25);
  f.rect(x0 - 1, base - 11, w + 2, 2, top);
  f.rect(x0 - 1, base - 11, w + 2, 1, lighten(top, 0.2));
  f.rect(x0, base - 9, w, 9, side);
  f.rect(x0, base - 9, w, 1, darken(side, 0.3));
  f.rect(x0, base - 1, w, 1, darken(side, 0.45));
}

/** Posts with a rope between them, from x0 to x1, standing at depth y. */
export function drawRope(f, x0, x1, y) {
  const posts = [];
  for (let x = x0; x <= x1; x += 10) posts.push(x);
  if (posts[posts.length - 1] !== x1) posts.push(x1);
  posts.forEach((x, i) => {
    f.blendRect(x - 1, y, 3, 1, C.black, 0.3);
    f.rect(x, y - 7, 1, 7, C.post);
    f.px(x, y - 8, C.postTop);
    const next = posts[i + 1];
    if (next === undefined) return;
    for (let rx = x + 1; rx < next; rx++) {
      const t = (rx - x) / (next - x);
      f.px(rx, y - 7 + Math.round(Math.sin(t * Math.PI) * 2), C.rope);
    }
  });
}

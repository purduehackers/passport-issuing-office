// People and animals. A figure stands with its feet on the line `y`; its shoes are on row y - 1.

import { mix, darken, lighten, plot, pick, rgb, glow as emit } from "./frame.js";
import { C, SKIN, HAIR, SHIRT, PANTS, BAGS } from "./palette.js";

// ---------------------------------------------------------------------------
// Looks

const HEAD_STYLES = ["short", "long", "bun", "cap", "bald", "curly", "beanie"];

/** A random traveler. */
export function makeLook(r, { kid = false, bags = true } = {}) {
  const shirt = pick(r, SHIRT);
  const bag = r();
  const look = {
    kind: "person",
    kid,
    head: pick(r, HEAD_STYLES),
    skin: pick(r, SKIN),
    hair: pick(r, HAIR),
    hat: pick(r, SHIRT),
    shirt,
    pants: pick(r, PANTS),
    shoes: r() < 0.5 ? C.white : C.black,
    bag: pick(r, BAGS),
    acc: !bags || kid ? (kid && r() < 0.3 ? "backpack" : null) : bag < 0.35 ? "suitcase" : bag < 0.6 ? "backpack" : null,
    dress: !kid && r() < 0.15,
    beard: !kid && r() < 0.15,
    ph: r() < 0.08,
  };
  if (look.ph) look.shirt = C.black;
  return look;
}

const STAFF = {
  officer: { head: "cap", hat: C.cap, shirt: C.uniform, pants: C.uniform, badge: C.epaulette },
  guard: { head: "cap", hat: rgb("#14123a"), shirt: rgb("#2f3a6e"), pants: rgb("#14123a"), badge: C.epaulette },
  janitor: { head: "cap", hat: rgb("#0f6e66"), shirt: rgb("#1a9a8f"), pants: rgb("#0f6e66") },
  barista: { head: "bun", shirt: C.white, pants: rgb("#2f8a4a"), apron: rgb("#2f8a4a") },
  pilot: { head: "cap", hat: C.black, shirt: C.white, pants: C.black, badge: C.epaulette },
  attendant: { head: "bun", shirt: rgb("#5a2bd6"), pants: rgb("#5a2bd6"), dress: true, badge: C.glider },
  crew: { head: "beanie", hat: C.vest, shirt: C.vest, pants: rgb("#24305e") },
  guide: { head: "cap", hat: rgb("#009c3b"), shirt: C.glider, pants: rgb("#002776") },
  police: { head: "cap", hat: rgb("#0d1430"), shirt: rgb("#1d2f6b"), pants: rgb("#0d1430"), badge: C.epaulette },
  hacker: { head: "short", shirt: C.black, pants: rgb("#24305e"), ph: true },
};

/** A uniformed look. Skin and hair still vary. */
export function staffLook(r, role, extra = {}) {
  return {
    ...makeLook(r, { bags: false }),
    head: "short",
    dress: false,
    beard: false,
    ph: false,
    shoes: C.black,
    ...STAFF[role],
    ...extra,
  };
}

// ---------------------------------------------------------------------------
// Sprites

const SIDE_HEADS = {
  short: ["..HHH..", ".HHHHH.", ".HHSSS.", ".HSSES.", "..SSS.."],
  long: ["..HHH..", ".HHHHH.", ".HHSSS.", "HHSSES.", "HH.SS.."],
  bun: ["..HH...", ".HHHH..", ".HHHHH.", ".HHSES.", "..SSS.."],
  cap: ["..CCC..", ".CCCCCC", ".HHSSS.", ".HSSES.", "..SSS.."],
  bald: ["..SSS..", ".SSSSS.", ".SSSSS.", ".SSSES.", "..SSS.."],
  curly: [".HHHHH.", "HHHHHHH", "HHHSSS.", ".HSSES.", "..SSS.."],
  beanie: ["..CCC..", ".CCCCC.", ".CCSSS.", ".HSSES.", "..SSS.."],
};
const FRONT_HEADS = {
  short: ["..HHH..", ".HHHHH.", ".HSSSH.", ".SESES.", "..SSS.."],
  long: ["..HHH..", ".HHHHH.", "HHSSSHH", "HSESESH", "H.SSS.H"],
  bun: ["...H...", "..HHH..", ".HHHHH.", ".SESES.", "..SSS.."],
  cap: ["..CCC..", ".CCCCC.", "CCCCCCC", ".SESES.", "..SSS.."],
  bald: ["..SSS..", ".SSSSS.", ".SSSSS.", ".SESES.", "..SSS.."],
  curly: [".HHHHH.", "HHHHHHH", "HHSSSHH", ".SESES.", "..SSS.."],
  beanie: ["..CCC..", ".CCCCC.", ".CCCCC.", ".SESES.", "..SSS.."],
};
const BACK_HEADS = {
  short: ["..HHH..", ".HHHHH.", ".HHHHH.", ".HHHHH.", "..SSS.."],
  long: ["..HHH..", ".HHHHH.", ".HHHHH.", ".HHHHH.", ".HHHHH."],
  bun: ["...H...", "..HHH..", ".HHHHH.", ".HHHHH.", "..SSS.."],
  cap: ["..CCC..", ".CCCCC.", ".CCCCC.", ".HHHHH.", "..SSS.."],
  bald: ["..SSS..", ".SSSSS.", ".SSSSS.", ".SSSSS.", "..SSS.."],
  curly: [".HHHHH.", "HHHHHHH", "HHHHHHH", ".HHHHH.", "..SSS.."],
  beanie: ["..CCC..", ".CCCCC.", ".CCCCC.", ".HHHHH.", "..SSS.."],
};

const SIDE_TORSO = ["..TTT..", ".TTTTT.", ".TTTTT.", ".TTTTT.", ".TTTTT.", ".PPPPP."];
const SIDE_TORSO_KID = ["..TTT..", ".TTTTT.", ".TTTTT.", ".PPPPP."];
const FRONT_TORSO = [".TTTTT.", "ATTTTTA", "ATTTTTA", "ATTTTTA", "STTTTTS", ".PPPPP."];
const FRONT_TORSO_KID = [".TTTTT.", "ATTTTTA", "STTTTTS", ".PPPPP."];

const DUCK = [
  "..WWW...",
  ".WWWEW..",
  ".WWWWOO.",
  "..WWW...",
  ".WWWWW..",
  "WWWWWWW.",
  "WWWWWWW.",
  ".WWWWW..",
];

const ROBOT = [
  "...L...",
  "...G...",
  ".GGGGG.",
  ".GVVVG.",
  ".GGGGG.",
  "..GGG..",
  ".MMMMM.",
  "GMMMMMG",
  "GMYMMMG",
  ".MMMMM.",
];

// Walk cycle. Each leg has a stance half (the foot is planted and moves back at ground speed)
// and a swing half (the foot lifts and comes forward). The phase advances with distance walked,
// so planted feet do not slide.
const STRIDE = { person: 2.5, kid: 1.6, duck: 1.5, robot: 2, run: 3.5 };
const strideOf = (a) => (a.look.kind !== "person" ? STRIDE[a.look.kind] : a.look.kid ? STRIDE.kid : a.pose === "run" ? STRIDE.run : STRIDE.person);
export const stepOf = (a) => Math.PI / (2 * strideOf(a));
export const heightOf = (look) => (look.kind === "duck" ? 9 : look.kind === "robot" ? 14 : look.kid ? 12 : 16);

function footAt(phase, stride) {
  const p = ((phase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  if (p < Math.PI) return { x: stride - (2 * stride * p) / Math.PI, lift: 0 };
  const q = (p - Math.PI) / Math.PI;
  return { x: -stride + 2 * stride * q, lift: Math.sin(q * Math.PI) * 2 };
}

/** Draws a two-pixel leg from the hip to the foot, with the knee bent forward while the foot is up. */
function drawLeg(put, hipX, hipY, foot, footY, color, shoe, { bend = 1, footWidth = 3 } = {}) {
  const lift = Math.round(foot.lift);
  const fx = Math.round(hipX + foot.x);
  const fy = footY - lift;
  const kx = Math.round(hipX + foot.x / 2 + (lift > 0 ? bend : 0));
  const ky = Math.round((hipY + fy) / 2);
  const leg = (x, y) => {
    put(x, y, color);
    put(x + 1, y, color);
  };
  plot(hipX, hipY, kx, ky, leg);
  plot(kx, ky, fx, fy - 1, leg);
  for (let i = 0; i < footWidth; i++) put(fx + i, fy, shoe);
}

const isWalking = (a) => a.pose === "walk" || a.pose === "run";

// ---------------------------------------------------------------------------
// People

/**
 * Draws a figure. The actor has `x`, `y` (the ground line), `look`, `face` ("side", "front" or "back"),
 * `dir` (1 faces right), `pose`, `phase` (walk cycle), and optionally `hold` and `dy`.
 */
export function drawActor(f, a, time) {
  const kind = a.look.kind;
  if (kind === "duck") return drawDuck(f, a);
  if (kind === "robot") return drawRobot(f, a, time);
  if (a.pose === "slip" || a.pose === "down") return drawFallen(f, a, time);
  if (a.face === "front" || a.face === "back") return drawFacing(f, a, time);
  return drawSide(f, a, time);
}

function colorsOf(look) {
  return {
    H: look.hair, S: look.skin, E: C.eye, T: look.shirt, P: look.dress ? look.shirt : look.pants,
    C: look.hat, A: darken(look.shirt, 0.18), B: look.hair,
  };
}

function headRows(table, look, face) {
  const rows = table[look.head] ?? table.short;
  if (!look.beard || face === "back") return rows;
  const copy = rows.slice();
  copy[4] = face === "front" ? "..BBB.." : "..SBB..";
  return copy;
}

/** The top row of a figure seen from the side. It dips by one while the legs are apart. */
function sideTop(a) {
  const walking = isWalking(a);
  const stride = strideOf(a);
  const spread = walking && Math.abs(footAt(a.phase, stride).x) > stride * 0.6;
  const height = 5 + (a.look.kid ? SIDE_TORSO_KID.length + 3 : SIDE_TORSO.length + 5);
  return Math.round(a.y + (a.dy ?? 0)) - height + (spread ? 1 : 0) + (a.pose === "crouch" ? 2 : 0);
}

function drawSide(f, a, time) {
  const look = a.look;
  const kid = look.kid;
  const walking = isWalking(a);
  const flip = a.dir === -1;
  const X = Math.round(a.x);
  const feetY = Math.round(a.y + (a.dy ?? 0));
  // Local coordinates face right. `put` mirrors them when the figure faces left.
  const put = (x, y, c) => f.px(X + (flip ? 6 - x : x), y, c);
  const stride = strideOf(a);
  const near = walking ? footAt(a.phase, stride) : { x: 0, lift: 0 };
  const far = walking ? footAt(a.phase + Math.PI, stride) : { x: 0, lift: 0 };
  const crouch = a.pose === "crouch" ? 2 : 0;
  const torso = kid ? SIDE_TORSO_KID : SIDE_TORSO;
  const y = sideTop(a);
  const hipY = y + 4 + torso.length;
  const footY = feetY - 1;
  const legColor = look.dress ? look.skin : look.pants;
  const map = colorsOf(look);

  drawLeg(put, 2, hipY, far, footY, darken(legColor, 0.35), darken(look.shoes, 0.4), { bend: 1 + crouch });

  // Arm: sleeve pixels then the hand, in local coordinates.
  const sleeve = darken(look.shirt, 0.2);
  const sh = y + 6;
  let arm = null;
  const pose = a.pose;
  if (look.acc === "suitcase" && !a.hold && pose !== "present") {
    const top = feetY - 7;
    for (let r = 0; r < 5; r++) for (let c = -7; c < -2; c++) put(c, top + r, r === 0 ? lighten(look.bag, 0.3) : r === 4 ? darken(look.bag, 0.25) : look.bag);
    put(-5, top + 2, darken(look.bag, 0.3));
    put(-7, feetY - 1, C.black);
    put(-3, feetY - 1, C.black);
    put(-7, feetY - 2, C.metalDark);
    put(-3, feetY - 2, C.metalDark);
    plot(kid ? 2 : 1, y + (kid ? 7 : 9), -3, top - 1, (x, yy) => put(x, yy, C.metalDark));
    arm = kid ? [[2, sh], [2, sh + 1], [2, y + 7]] : [[2, sh + 1], [1, sh + 2], [1, y + 9]];
  }

  f.sprite(X, y, [...headRows(SIDE_HEADS, look, "side"), ...torso], map, flip, 7);
  if (look.apron) for (let r = 1; r < 5; r++) put(5, y + 5 + r, look.apron);
  if (look.badge && !kid) put(3, y + 5, look.badge);
  if (look.ph) {
    put(4, y + 6, C.glider);
    put(5, y + 7, C.glider);
    put(3, y + 8, C.glider);
    put(4, y + 8, C.glider);
    put(5, y + 8, C.glider);
  }
  if (look.dress) for (let c = 0; c < 7; c++) put(c, hipY, look.shirt);
  drawLeg(put, 3, hipY, near, footY, legColor, look.shoes, { bend: 1 + crouch });
  if (look.acc === "backpack") for (let r = 6; r < 10; r++) put(0, y + r, look.bag);

  const hand = (x, yy) => put(x, yy, look.skin);
  if (pose === "present") {
    put(5, sh + 1, sleeve);
    hand(6, sh + 1);
    hand(7, sh + 1);
    for (let r = 5; r < 8; r++) for (let c = 8; c < 10; c++) put(c, y + r, r === 6 && c === 8 ? C.glider : C.passport);
  } else if (pose === "armsup") {
    put(2, sh - 1, darken(sleeve, 0.3));
    put(2, sh - 2, darken(sleeve, 0.3));
    put(1, sh - 3, darken(look.skin, 0.3));
    put(4, sh - 1, sleeve);
    put(4, sh - 2, sleeve);
    hand(5, sh - 3);
  } else if (pose === "wave") {
    const w = Math.floor(time * 6) % 2;
    put(4, sh, sleeve);
    put(5, sh - 1, sleeve);
    hand(5 + w, sh - 2);
  } else if (pose === "hug") {
    put(4, sh, sleeve);
    put(5, sh, sleeve);
    put(6, sh, sleeve);
    hand(7, sh);
  } else if (pose === "point") {
    put(4, sh, sleeve);
    put(5, sh, sleeve);
    hand(6, sh);
    hand(7, sh - 1);
  } else if (pose === "push" || a.hold === "push") {
    put(4, sh + 2, sleeve);
    put(5, sh + 2, sleeve);
    hand(6, sh + 2);
  } else if (a.hold === "phone") {
    put(3, sh, sleeve);
    put(3, sh - 1, sleeve);
    hand(2, y + 4);
    put(2, y + 2, C.ink);
    put(2, y + 3, C.ink);
  } else if (a.hold === "cup" || a.hold === "snack") {
    const sip = a.hold === "cup" && Math.sin(time * 0.9 + a.x) > 0.93;
    const item = a.hold === "cup" ? C.white : a.snackColor ?? C.neon;
    if (sip) {
      put(4, sh, sleeve);
      hand(5, y + 4);
      put(5, y + 3, item);
      put(6, y + 3, item);
    } else {
      put(4, sh + 1, sleeve);
      hand(5, sh + 2);
      put(6, sh + 1, item);
      put(6, sh + 2, item);
      if (a.hold === "cup" && Math.floor(time * 2 + a.x) % 3 === 0) put(6, sh - 1, C.steam);
    }
  } else if (a.hold === "mop") {
    put(4, sh + 1, sleeve);
    hand(5, sh + 2);
    const swish = Math.round(Math.sin(time * 5) * 1.5);
    plot(4, sh, 9 + swish, footY - 1, (x, yy) => put(x, yy, C.woodLight));
    for (let i = -1; i < 3; i++) put(9 + swish + i, footY, C.steam);
  } else if (a.hold === "wand") {
    put(4, sh + 1, sleeve);
    put(5, sh + 1, sleeve);
    hand(6, sh + 1);
    put(7, sh + 1, C.black);
    put(8, sh + 1, C.black);
    put(9, sh + 1, Math.floor(time * 8) % 2 ? C.navGreen : C.navRed);
  } else if (a.hold === "flag" || a.hold === "balloon" || a.hold === "leash" || a.hold === "carry") {
    put(4, sh + 1, sleeve);
    hand(5, sh + 2);
  } else if (!arm) {
    const swing = walking ? Math.max(-2, Math.min(2, Math.round((-near.x / stride) * 1.6))) : 0;
    const o = kid ? -1 : 0;
    arm = [[3 + Math.round(swing * 0.3), sh + 1 + o], [3 + Math.round(swing * 0.65), sh + 2 + o], [3 + swing, sh + 3 + o]];
  }
  if (arm) {
    put(arm[0][0], arm[0][1], sleeve);
    put(arm[1][0], arm[1][1], sleeve);
    hand(arm[2][0], arm[2][1]);
  }
}

function drawFacing(f, a, time) {
  const look = a.look;
  const kid = look.kid;
  const back = a.face === "back";
  const walking = isWalking(a);
  const X = Math.round(a.x);
  const feetY = Math.round(a.y + (a.dy ?? 0));
  const hold = a.hold;
  const pose = a.pose;
  const raised =
    pose === "cheer" || pose === "armsup" || hold === "sign" || hold === "glass" || hold === "camera" ? "both" : hold === "phone" ? "right" : null;
  let torso = kid ? FRONT_TORSO_KID : FRONT_TORSO;
  if (raised) {
    const last = torso.length - 1;
    torso = torso.map((row, i) => (i === 0 || i === last ? row : raised === "both" ? "." + row.slice(1, 6) + "." : row.slice(0, 6) + "."));
  }
  const legRows = kid ? 2 : 4;
  const crouch = pose === "crouch" ? 2 : 0;
  const y = feetY - (5 + torso.length + legRows + 1) + crouch;
  const legTop = y + 5 + torso.length;
  const s = walking ? Math.sin(a.phase) : 0;
  const lifts = [s > 0.35 ? 1 : 0, s < -0.35 ? 1 : 0];
  const legColor = look.dress ? look.skin : look.pants;
  const put = (x, yy, c) => f.px(X + x, yy, c);

  // Suitcase beside the figure.
  if (look.acc === "suitcase" && !hold) {
    const top = feetY - 6;
    const sx = back ? -4 : 7;
    for (let r = 0; r < 5; r++) for (let c = 0; c < 4; c++) put(sx + c, top + r, r === 0 ? lighten(look.bag, 0.3) : look.bag);
    put(sx + 1, feetY - 1, C.black);
    put(sx + 2, top - 1, C.ink);
  }

  for (let i = 0; i < 2; i++) {
    const lx = 1 + i * 3;
    const bottom = feetY - 1 - lifts[i];
    for (let yy = legTop; yy < bottom; yy++) {
      put(lx, yy, legColor);
      put(lx + 1, yy, legColor);
    }
    put(lx, bottom, look.shoes);
    put(lx + 1, bottom, look.shoes);
  }

  f.sprite(X, y, [...headRows(back ? BACK_HEADS : FRONT_HEADS, look, a.face), ...torso], colorsOf(look));
  if (look.dress) for (let c = 0; c < 7; c++) put(c, legTop - 1, look.shirt);
  if (!back) {
    if (look.apron) for (let r = 1; r < torso.length - 1; r++) for (let c = 2; c < 5; c++) put(c, y + 5 + r, look.apron);
    if (look.badge && !kid) put(4, y + 6, look.badge);
    if (look.ph) {
      put(3, y + 6, C.glider);
      put(4, y + 7, C.glider);
      put(2, y + 8, C.glider);
      put(3, y + 8, C.glider);
      put(4, y + 8, C.glider);
    }
  } else if (look.acc === "backpack") {
    for (let r = 1; r < torso.length - 1; r++) for (let c = 1; c < 6; c++) put(c, y + 5 + r, r === 1 ? lighten(look.bag, 0.25) : look.bag);
  }

  // Raised arms and things in hand.
  const sleeve = darken(look.shirt, 0.18);
  const hand = (x, yy) => put(x, yy, look.skin);
  const arm = (x0, y0, x1, y1) => plot(x0, y0, x1, y1, (px, py) => put(px, py, sleeve));
  if (pose === "cheer") {
    arm(0, y + 6, -1, y + 3);
    arm(6, y + 6, 7, y + 3);
    hand(-1, y + 2);
    hand(7, y + 2);
  } else if (raised === "both" && hold !== "camera") {
    const top = hold === "sign" ? y - 1 : hold === "glass" ? y + 1 : y;
    arm(0, y + 6, 0, top + 1);
    arm(6, y + 6, 6, top + 1);
    hand(0, top);
    hand(6, top);
  } else if (hold === "camera") {
    arm(0, y + 6, 0, y + 5);
    arm(6, y + 6, 6, y + 5);
    hand(1, y + 4);
    hand(5, y + 4);
    if (!back) {
      for (let c = 1; c < 6; c++) put(c, y + 3, C.ink);
      put(3, y + 3, C.metal);
    }
  } else if (hold === "phone") {
    arm(6, y + 6, 6, y + 5);
    hand(5, y + 4);
    if (!back) put(6, y + 3, C.ink);
  } else if (hold === "mop") {
    for (let yy = y + 3; yy < feetY - 1; yy++) put(7, yy, C.woodLight);
    hand(7, y + 9);
    for (let c = 6; c < 10; c++) put(c, feetY - 1, C.steam);
  } else if (hold === "cup" || hold === "snack") {
    const item = hold === "cup" ? C.white : a.snackColor ?? C.neon;
    put(7, y + 8, item);
    put(7, y + 9, item);
    if (hold === "cup" && Math.floor(time * 2 + a.x) % 3 === 0) put(7, y + 7, C.steam);
  }
}

// ---------------------------------------------------------------------------
// Falling and carried

// Seen from the side, facing right. The figure fell toward its feet, so its head is behind.
const SLIP = [
  "...S.......",
  "...A....PP.",
  "...A...PP..",
  "HHHA..PP...",
  "HHSSTTTP...",
  "HSESTTTT...",
  ".SS.TTTT...",
];
const FALLEN = [
  ".HHH.S...........",
  "HHHSSATTTTTT.....",
  "HHSESTTTTTTTPPPP.",
  ".HSS.TTTTTTTPPPP.",
];
// Over the right shoulder of the one who carries it: head and arm hang behind, legs stick out in front.
const CARRIED = [
  ".HHH..TTTTT.....",
  "HHHSSTTTTTTPPPP.",
  "HHSESTTTTTTPPPP.",
  ".SS.A...........",
];

function bodyColors(look) {
  const head = look.head === "cap" || look.head === "beanie" ? look.hat : look.head === "bald" ? look.skin : look.hair;
  return { H: head, S: look.skin, E: C.eye, T: look.shirt, P: look.dress ? look.skin : look.pants, A: darken(look.shirt, 0.2) };
}

/** A figure that slips on a wet floor: pose "slip" while in the air (`dy` lifts it), then "down" on its back, seeing stars. */
function drawFallen(f, a, time) {
  const look = a.look;
  const flip = a.dir === -1;
  const X = Math.round(a.x);
  const feetY = Math.round(a.y);
  const put = (x, y, c) => f.px(X + (flip ? 6 - x : x), y, c);
  const map = bodyColors(look);
  const down = a.pose === "down";
  const rows = down ? FALLEN : SLIP;
  const ox = down ? -5 : -2;
  const top = feetY - rows.length + Math.round(a.dy ?? 0);
  rows.forEach((row, r) => [...row].forEach((ch, c) => map[ch] && put(ox + c, top + r, map[ch])));
  if (down) {
    for (let r = 1; r < 4; r++) put(ox + 16, top + r - 1, look.shoes);
    for (let i = 0; i < 3; i++) {
      const t = time * 5 + i * 2.1;
      put(ox + 2 + Math.round(Math.cos(t) * 4), top - 3 + Math.round(Math.sin(t) * 1.5), C.glider);
    }
  } else {
    put(ox + 9, top, look.shoes);
    put(ox + 10, top, look.shoes);
  }
}

/** The figure that `a` carries over the shoulder, kicking. Draw it after `a`. */
export function drawCarried(f, a, time) {
  const look = a.carry;
  const flip = a.dir === -1;
  const X = Math.round(a.x);
  const put = (x, y, c) => f.px(X + (flip ? 6 - x : x), y, c);
  const top = sideTop(a) + 4;
  const ox = -6;
  const map = bodyColors(look);
  CARRIED.forEach((row, r) => [...row].forEach((ch, c) => map[ch] && put(ox + c, top + r, map[ch])));
  const kick = Math.floor(time * 6) % 2;
  put(ox + 15, top + 1 - kick, look.shoes);
  put(ox + 15, top + 2 - kick, look.shoes);
  // The homework, flapping in the hanging hand.
  const flap = Math.floor(time * 4) % 2;
  put(ox + 4, top + 4, look.skin);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3 - flap; c++) put(ox + 3 + c, top + 5 + r, r === 1 ? C.ink : C.white);
  put(ox + 12, top + 1, a.look.skin);
}

// ---------------------------------------------------------------------------
// Sitting and lying

/** A figure sitting on a seat that faces us. Its shoes rest on `base`. */
export function drawSitterFront(f, x, base, look, prop, time) {
  const X = Math.round(x);
  const y = base - 14;
  const asleep = prop === "sleep";
  const glow = prop === "laptop" || prop === "phone";
  const face = glow ? { ...look, skin: mix(look.skin, C.laptop, 0.2) } : look;
  const map = { ...colorsOf(face), P: look.dress ? look.shirt : look.pants };
  let head = headRows(FRONT_HEADS, look, "front");
  if (asleep) head = head.map((row) => row.replace(/E/g, "H"));
  const legs = look.dress ? look.skin : look.pants;
  const put = (dx, dy, c) => f.px(X + dx, dy, c);
  // Legs and shoes, then the lap, torso and head.
  for (const lx of [1, 4]) {
    put(lx, y + 11, legs);
    put(lx + 1, y + 11, legs);
    put(lx, y + 12, legs);
    put(lx + 1, y + 12, legs);
    put(lx, y + 13, look.shoes);
    put(lx + 1, y + 13, look.shoes);
  }
  f.sprite(X, y + 5, [".TTTTT.", "ATTTTTA", "ATTTTTA", "STTTTTS", ".PPPPP.", ".PPPPP."], map);
  f.sprite(X + (asleep ? 1 : 0), y + (asleep ? 1 : 0), head, map);
  if (look.ph) {
    put(3, y + 6, C.glider);
    put(4, y + 7, C.glider);
    put(2, y + 8, C.glider);
    put(3, y + 8, C.glider);
    put(4, y + 8, C.glider);
  }
  const skin = face.skin;
  if (prop === "laptop") {
    f.rect(X + 1, y + 7, 5, 3, C.metalDark);
    f.rect(X + 1, y + 7, 5, 1, C.metal);
    put(3, y + 8, emit(Math.sin(time * 7 + x) > -0.8 ? C.laptop : C.laptopDim));
    put(0, y + 9, skin);
    put(6, y + 9, skin);
  } else if (prop === "book") {
    f.rect(X + 1, y + 6, 5, 3, C.book);
    put(3, y + 6, C.white);
    put(3, y + 7, C.white);
    put(3, y + 8, C.white);
    put(0, y + 7, skin);
    put(6, y + 7, skin);
  } else if (prop === "phone") {
    put(2, y + 8, skin);
    put(4, y + 8, skin);
    put(3, y + 7, emit(Math.sin(time * 3 + x) > 0 ? C.laptop : C.laptopDim));
    put(3, y + 8, C.ink);
  } else if (prop === "noodles") {
    f.rect(X + 2, y + 7, 3, 2, C.white);
    put(3, y + 7, C.neon);
    const up = Math.sin(time * 2 + x) > 0.5;
    put(4, up ? y + 4 : y + 6, C.woodLight);
    put(5, up ? y + 5 : y + 5, C.woodLight);
    if (Math.floor(time * 2) % 2) put(3, y + 6, C.steam);
  } else if (prop === "cat") {
    f.rect(X + 1, y + 8, 5, 2, C.cat);
    put(1, y + 7, C.cat);
    put(1, y + 6, C.cat);
    put(2, y + 7, C.cat);
    put(1, y + 7, C.eye);
    put(6, y + 9 - (Math.floor(time * 2) % 2), C.catDark);
  } else if (prop === "baby") {
    f.rect(X + 1, y + 7, 5, 3, C.white);
    f.rect(X + 2, y + 6, 3, 2, SKIN[1]);
    put(3, y + 6, HAIR[3]);
    put(0, y + 8, skin);
    put(6, y + 8, skin);
  }
}

/** A row of seats that face us. Returns nothing; seats are 9 pixels apart. */
export function drawSeatsFront(f, x0, count, base) {
  for (let i = 0; i < count; i++) {
    const x = x0 + i * 9;
    f.rect(x, base - 12, 8, 6, C.seat);
    f.rect(x, base - 12, 8, 1, C.seatLight);
    f.rect(x, base - 6, 8, 2, C.seatLight);
    f.rect(x, base - 4, 8, 1, C.seatDark);
    if (i > 0) f.rect(x - 1, base - 8, 1, 4, C.seatDark);
  }
  f.rect(x0 - 1, base - 3, count * 9, 1, C.seatDark);
  for (let i = 0; i < count; i += 2) f.rect(x0 + i * 9 + 3, base - 2, 2, 2, C.seatDark);
}

/** Head and shoulders of a figure seen from the front or back. The caller covers the rest. */
export function drawBust(f, x, y, look, face, rows = 4) {
  const head = headRows(face === "back" ? BACK_HEADS : FRONT_HEADS, look, face);
  const torso = FRONT_TORSO.slice(0, rows);
  f.sprite(x, y, [...head, ...torso], colorsOf(look));
  if (face !== "back" && look.ph) f.px(x + 3, y + 7, C.glider);
  if (face !== "back" && look.apron) for (let r = 6; r < 5 + rows; r++) f.px(x + 3, y + r, look.apron);
}

/** A figure asleep across seats, head to the left. `y` is the seat surface. */
export function drawLying(f, x, y, look) {
  const X = Math.round(x);
  f.rect(X, y - 4, 4, 3, look.hair);
  f.rect(X + 1, y - 2, 3, 1, look.skin);
  f.px(X + 3, y - 3, look.skin);
  f.rect(X + 4, y - 4, 7, 3, look.shirt);
  f.rect(X + 4, y - 4, 7, 1, lighten(look.shirt, 0.15));
  f.rect(X + 11, y - 3, 6, 2, look.pants);
  f.rect(X + 17, y - 4, 1, 3, look.shoes);
}

// ---------------------------------------------------------------------------
// Animals and robots

function drawDuck(f, a) {
  const walking = isWalking(a);
  const flip = a.dir === -1;
  const X = Math.round(a.x);
  const feetY = Math.round(a.y);
  const put = (x, y, c) => f.px(X + (flip ? 6 - x : x), y, c);
  const near = walking ? footAt(a.phase, STRIDE.duck) : { x: 0, lift: 0 };
  const far = walking ? footAt(a.phase + Math.PI, STRIDE.duck) : { x: 0, lift: 0 };
  const spread = walking && Math.abs(near.x) > STRIDE.duck * 0.6;
  const y = feetY - 9 - (walking && !spread ? 1 : 0);
  put(3 + Math.round(far.x), feetY - 1 - Math.round(far.lift / 2), darken(C.beak, 0.3));
  f.sprite(X, y, DUCK, { W: C.white, E: C.eye, O: C.beak }, flip);
  put(3 + Math.round(near.x), feetY - 1 - Math.round(near.lift / 2), C.beak);
  put(4 + Math.round(near.x), feetY - 1 - Math.round(near.lift / 2), C.beak);
  if (a.pose === "present") f.rect(flip ? X - 2 : X + 7, y + 2, 2, 2, C.passport);
}

function drawRobot(f, a, time) {
  const walking = isWalking(a);
  const flip = a.dir === -1;
  const X = Math.round(a.x);
  const feetY = Math.round(a.y);
  const put = (x, y, c) => f.px(X + (flip ? 6 - x : x), y, c);
  const near = walking ? footAt(a.phase, STRIDE.robot) : { x: 0, lift: 0 };
  const far = walking ? footAt(a.phase + Math.PI, STRIDE.robot) : { x: 0, lift: 0 };
  const y = feetY - 14;
  const stiff = { bend: 0, footWidth: 2 };
  drawLeg(put, 2, y + 9, { x: far.x, lift: far.lift * 0.6 }, feetY - 1, darken(C.metal, 0.35), darken(C.ink, 0.3), stiff);
  const blink = Math.floor(time * 3) % 2 ? C.navRed : rgb("#5a1a1a");
  f.sprite(X, y, ROBOT, { L: blink, G: C.metal, V: C.screen, M: rgb("#7a739f"), Y: C.glider }, flip);
  drawLeg(put, 3, y + 9, { x: near.x, lift: near.lift * 0.6 }, feetY - 1, C.metal, C.ink, stiff);
  if (a.pose === "present") {
    put(7, y + 7, C.metal);
    put(8, y + 7, C.metal);
    for (let r = 6; r < 9; r++) for (let c = 9; c < 11; c++) put(c, y + r, C.passport);
  } else if (a.pose === "armsup") {
    put(0, y + 6, C.metal);
    put(6, y + 6, C.metal);
    put(0, y + 5, C.metal);
    put(6, y + 5, C.metal);
  }
}

/** A pigeon. `p.state` is "peck", "walk" or "fly". */
export function drawPigeon(f, p, time) {
  const flip = p.dir === -1;
  const X = Math.round(p.x);
  const Y = Math.round(p.y);
  const put = (x, y, c) => f.px(X + (flip ? 5 - x : x), y, c);
  if (p.state === "fly") {
    const up = Math.floor(time * 14 + p.x) % 2;
    put(1, Y - 3, C.pigeon);
    put(2, Y - 3, C.pigeon);
    put(3, Y - 3, C.pigeon);
    put(4, Y - 4, C.pigeonNeck);
    put(5, Y - 4, C.beak);
    put(0, Y - 3, C.pigeonDark);
    put(1, up ? Y - 5 : Y - 2, C.pigeonDark);
    put(2, up ? Y - 5 : Y - 2, C.pigeonDark);
    put(3, up ? Y - 4 : Y - 2, C.pigeonDark);
    return;
  }
  const peck = p.state === "peck" && Math.sin(time * 6 + p.seed) > 0.4;
  const hop = p.state === "walk" && Math.floor(time * 8 + p.seed) % 2 ? 1 : 0;
  put(0, Y - 3 - hop, C.pigeonDark);
  put(1, Y - 3 - hop, C.pigeon);
  put(2, Y - 3 - hop, C.pigeonDark);
  put(3, Y - 3 - hop, C.pigeon);
  put(1, Y - 2 - hop, C.pigeon);
  put(2, Y - 2 - hop, C.pigeon);
  put(3, Y - 2 - hop, C.pigeon);
  if (peck) {
    put(4, Y - 2, C.pigeonNeck);
    put(5, Y - 1, C.beak);
  } else {
    put(4, Y - 4 - hop, C.pigeonNeck);
    put(4, Y - 5 - hop, C.pigeon);
    put(5, Y - 5 - hop, C.beak);
    put(4, Y - 3 - hop, C.pigeonNeck);
  }
  put(2, Y - 1, C.beak);
  put(3, Y - 1, C.beak);
}

export function drawDuckling(f, x, y, dir, time, seed) {
  const X = Math.round(x);
  const bob = Math.floor(time * 8 + seed) % 2;
  const put = (dx, dy, c) => f.px(X + (dir === -1 ? 3 - dx : dx), y + dy - bob, c);
  const yellow = rgb("#ffe066");
  put(1, -3, yellow);
  put(2, -3, yellow);
  put(3, -3, C.beak);
  put(0, -2, yellow);
  put(1, -2, yellow);
  put(2, -2, yellow);
  put(0, -1, yellow);
  put(1, -1, yellow);
  put(2, -1, yellow);
  put(2, -3, C.eye);
  put(1, -3, yellow);
}

/** A dog seen from the side. */
export function drawDog(f, d, time) {
  const flip = d.dir === -1;
  const X = Math.round(d.x);
  const Y = Math.round(d.y);
  const put = (x, y, c) => f.px(X + (flip ? 9 - x : x), y, c);
  const walking = d.pose === "walk";
  const step = walking ? Math.floor(d.phase * 2) % 2 : 0;
  const sit = d.pose === "sit";
  const wag = Math.floor(time * 10 + X) % 2;
  const body = C.dog;
  const dark = C.dogDark;
  if (sit) {
    put(1, Y - 6 + wag, dark);
    for (let c = 2; c < 6; c++) for (let r = 2; r < 5; r++) put(c, Y - r - 1, body);
    put(4, Y - 1, body);
    put(5, Y - 1, body);
    put(2, Y - 1, dark);
    for (let c = 5; c < 8; c++) for (let r = 5; r < 8; r++) put(c, Y - r, body);
    put(8, Y - 6, body);
    put(9, Y - 6, C.black);
    put(7, Y - 7, C.eye);
    put(5, Y - 8, dark);
    put(6, Y - 8, dark);
    return;
  }
  put(0, Y - 6 + wag, dark);
  put(1, Y - 5, dark);
  for (let c = 1; c < 7; c++) for (let r = 3; r < 6; r++) put(c, Y - r, r === 5 ? lighten(body, 0.1) : body);
  put(1, Y - 2 + step, dark);
  put(2, Y - 1 - step, dark);
  put(5, Y - 2 + (1 - step), body);
  put(6, Y - 1 - (1 - step), body);
  put(1, Y - 1, step ? dark : 0);
  for (let c = 6; c < 9; c++) for (let r = 5; r < 8; r++) put(c, Y - r, body);
  put(9, Y - 6, body);
  put(9, Y - 5, C.black);
  put(8, Y - 7, C.eye);
  put(6, Y - 8, dark);
  put(7, Y - 8, dark);
  if (d.sniff) put(9, Y - 5, Math.floor(time * 12) % 2 ? C.black : body);
}

/** A cat lying down, tail swishing. */
export function drawCat(f, x, y, time) {
  const X = Math.round(x);
  const sw = Math.round(Math.sin(time * 2) * 1.5);
  const c = C.cat;
  const d = C.catDark;
  f.rect(X + 2, y - 3, 6, 3, c);
  f.px(X + 3, y - 3, d);
  f.px(X + 5, y - 3, d);
  f.rect(X + 7, y - 5, 3, 3, c);
  f.px(X + 7, y - 6, c);
  f.px(X + 9, y - 6, c);
  f.px(X + 8, y - 4, C.eye);
  f.px(X + 1, y - 2, d);
  f.px(X, y - 2 + Math.min(0, sw), d);
  f.px(X - 1, y - 3 + sw, d);
  f.px(X + 8, y - 1, mix(c, C.white, 0.5));
}

/** A tiny ground worker for outside the windows. */
export function drawTinyWorker(f, x, y, dir, arms, color = C.vest) {
  const X = Math.round(x);
  const put = (dx, dy, c) => f.px(X + (dir === -1 ? 2 - dx : dx), y + dy, c);
  put(1, -8, rgb("#c68857"));
  put(1, -9, C.vest);
  for (let r = -7; r < -3; r++) for (let c = 0; c < 3; c++) put(c, r, color);
  put(1, -5, C.white);
  put(0, -3, C.ink);
  put(2, -3, C.ink);
  put(0, -2, C.ink);
  put(2, -2, C.ink);
  put(0, -1, C.black);
  put(2, -1, C.black);
  if (arms === "up") {
    put(-1, -8, C.wand);
    put(-1, -9, C.wand);
    put(3, -8, C.wand);
    put(3, -9, C.wand);
  } else if (arms === "down") {
    put(-1, -5, C.wand);
    put(-1, -4, C.wand);
    put(3, -5, C.wand);
    put(3, -4, C.wand);
  } else if (arms === "lift") {
    put(3, -6, color);
  }
}

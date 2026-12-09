// The hall seen from the front: the huge window and the marble floor with rugs in front of it.
// Also the gate door, signs and the departures board.

import { Frame, bayer, mix, darken, textWidth, glow, FLAP, ARCH } from "./frame.js";
import { C, GATE_ROUTE, ROUTES, STATUS_COLORS, BOARD_COLUMNS } from "./palette.js";
import { drawCat } from "./people.js";

const DOOR_W = 10;
const DOOR_H = 24;
const MULLION = 52;

/** Ceiling, window, the walls at both ends and the floor. The window stays transparent so the outside shows. */
export function buildHall(L) {
  const { W, H, top, floorY, glass, rows, checkin, control } = L;
  const s = new Frame(W, H);
  s.mat = ARCH;

  // The top of the window frame.
  for (let y = 0; y < top; y++) for (let x = 0; x < W; x++) s.px(x, y, y === top - 1 ? C.frameLight : C.frame);

  // The window.
  const h = floorY - top;
  const transom = top + Math.round(h * 0.3);
  const span = glass[1] - glass[0];
  const panes = Math.max(2, Math.round(span / MULLION));
  for (let x = 0; x < W; x++) {
    for (let y = top; y < floorY; y++) {
      const up = floorY - y;
      const k = Math.round(((x - glass[0]) * panes) / span) - ((x - glass[0]) * panes) / span;
      const mullion = Math.abs(k * (span / panes)) < 1.5 || x === glass[0] || x === glass[1] - 1;
      if (up <= 3) s.px(x, y, up === 3 ? C.frameLight : C.frame);
      else if (y < top + 2) s.px(x, y, C.frame);
      else if (mullion) s.px(x, y, k >= 0 ? C.frameLight : C.frame);
      else if (y === transom || y === transom + 1) s.px(x, y, y === transom ? C.frameLight : C.frame);
      else {
        const streak = (x + y * 0.5) % 60;
        if (streak < 6) s.tint(x, y, C.white, 0.05);
        else if (streak > 13 && streak < 15) s.tint(x, y, C.white, 0.07);
      }
    }
  }

  // The floor: rows of marble tiles that get deeper toward us, a gold line along the window, and rugs.
  const rugs = [
    { x0: checkin.x0 - 4, x1: checkin.x1 + 4, y0: rows.back + 8, y1: rows.back + 22, color: C.rope },
    { x0: control.x0 - 6, x1: control.x1 + 2, y0: rows.back + 8, y1: rows.back + 34, color: C.passport },
    { x0: L.lounge.x - 44, x1: L.lounge.x + 44, y0: L.lounge.y - 8, y1: H - 1, color: C.screen },
    { x0: L.kids.x - 22, x1: L.kids.x + 30, y0: L.kids.y - 16, y1: H - 1, color: C.ballA, check: true },
  ];
  let rowTop = floorY;
  let rowH = 3;
  let rowIndex = 0;
  for (let y = floorY; y < H; y++) {
    if (y - rowTop >= rowH) {
      rowTop = y;
      rowH += 1;
      rowIndex++;
    }
    const d = y - floorY;
    const joint = 14 + rowH * 2;
    for (let x = 0; x < W; x++) {
      let c = rowIndex % 2 ? C.marbleB : C.marbleA;
      if (y === rowTop) c = C.marbleSeam;
      else if ((x + rowIndex * 11) % joint === 0) c = C.marbleSeam;
      if (d === 4 || d === 5) c = d === 4 ? C.inlay : mix(C.inlay, c, 0.5);
      const vein = Math.sin(x * 0.21 + y * 0.83 + Math.sin(x * 0.07 - y * 0.2) * 4);
      if (vein > 0.985) c = mix(c, C.marbleSeam, 0.6);
      // The window frames show in the polished floor near the glass.
      if (d < 14 && x >= glass[0] && x < glass[1]) {
        const k = ((x - glass[0]) * panes) / span;
        if (Math.abs(k - Math.round(k)) * (span / panes) < 1.5) c = mix(c, C.frame, 0.35 * (1 - d / 14));
      }
      for (const rug of rugs) {
        if (x < rug.x0 || x > rug.x1 || y < rug.y0 || y > rug.y1) continue;
        const edge = x < rug.x0 + 2 || x > rug.x1 - 2 || y === rug.y0 || y === rug.y1;
        const dark = darken(rug.color, 0.35);
        if (edge) c = mix(rug.color, C.black, 0.25);
        else if (rug.check) c = (Math.floor(x / 5) + Math.floor(y / 3)) % 2 ? mix(C.ballC, C.marbleA, 0.3) : mix(rug.color, C.marbleA, 0.25);
        else c = (x + y * 2) % 7 === 0 ? mix(dark, rug.color, 0.4) : dark;
      }
      if (d < 3) c = mix(c, C.black, 0.25 - d * 0.07);
      const shade = Math.max(0, (y - H * 0.88) / (H * 0.12)) * 0.18;
      if (shade > 0) c = mix(c, C.floorBottom, shade);
      s.px(x, y, c);
    }
  }
  return s;
}

/** A door in the wall at column x, open by `open` (0 to 1), with warm light behind it. */
export function drawDoor(f, L, x, open) {
  const half = DOOR_W / 2;
  const gap = Math.round(open * half);
  for (let c = x - half - 1; c <= x + half + 1; c++) {
    const b = L.base(c);
    const top = b - DOOR_H;
    const k = c - x;
    if (Math.abs(k) > half) {
      f.rect(c, top - 1, 1, DOOR_H + 1, C.frameLight);
      continue;
    }
    f.px(c, top - 1, C.frameLight);
    const inside = Math.abs(k) < gap;
    for (let y = top; y < b; y++) {
      if (inside) f.px(c, y, glow(mix(C.doorWarm, C.doorGlow, 0.3 + ((y - top) / DOOR_H) * 0.4)));
      else f.blend(c, y, C.glass, 0.35);
    }
    if (!inside) f.px(c, top, C.frameLight);
    if (inside) for (let y = b; y < b + 6; y++) if (bayer(c, y) < open * 0.5 * (1 - (y - b) / 6)) f.blend(c, y, C.doorGlow, 0.3);
  }
  f.rect(x - 2, L.base(x) - DOOR_H - 3, 5, 1, glow(open > 0.05 ? C.navGreen : C.navRed));
}

/** A sign on two posts that stand on the floor at `base`, with its top at y. */
export function drawPostSign(f, x, y, lines, color, base) {
  const w = Math.max(...lines.map(textWidth)) + 4;
  const h = lines.length * 6 + 3;
  const x0 = Math.round(x - w / 2);
  for (const px of [x0 + 2, x0 + w - 3]) f.rect(px, y + h, 1, base - y - h, C.metalDark);
  drawHangingSign(f, x, y, lines, color, false);
}

/** A lit sign facing us, with one or more lines, hanging from two short rods. */
export function drawHangingSign(f, x, y, lines, color, rods = true) {
  const w = Math.max(...lines.map(textWidth)) + 4;
  const h = lines.length * 6 + 3;
  const x0 = Math.round(x - w / 2);
  if (rods) {
    f.rect(x0 + 2, y - 4, 1, 4, C.gear);
    f.rect(x0 + w - 3, y - 4, 1, 4, C.gear);
  }
  f.rect(x0, y, w, h, C.boardBg);
  f.rect(x0, y, w, 1, C.frameLight);
  f.blendRect(x0 - 1, y - 1, w + 2, h + 2, color, 0.12);
  lines.forEach((line, i) => f.text(x0 + Math.round((w - textWidth(line)) / 2), y + 2 + i * 6, line, glow(color)));
}

// ---------------------------------------------------------------------------
// Departures board, hanging from the top of the window in the middle.

export function createBoard(s) {
  let rows = [];
  let offset = 0;
  let timer = 4;

  const reset = () => {
    rows = [GATE_ROUTE, ...ROUTES.slice(0, 2)].map((route) => ({ route, flipUntil: 0 }));
    offset = 0;
  };
  reset();

  function box() {
    const { W, L } = s;
    const full = BOARD_COLUMNS[0] + BOARD_COLUMNS[1] + BOARD_COLUMNS[2] + 2;
    const chars = Math.min(full, Math.floor((Math.min(W * 0.5, L.glass[1] - L.glass[0] - 20) - 3) / 4));
    if (chars < BOARD_COLUMNS[0] + BOARD_COLUMNS[2] + 1) return null;
    const w = chars * 4 + 3;
    const h = rows.length * 7 + 3;
    return { chars, w, h, x: Math.round(L.board.x - w / 2), y: L.board.y - h - 3 };
  }

  function lineOf([flight, place, status], chars) {
    const [a, , c] = BOARD_COLUMNS;
    const placeW = chars - a - c - 2;
    const parts = [[flight.padEnd(a), C.boardText]];
    if (placeW >= 4) parts.push([" " + place.slice(0, placeW).padEnd(placeW), C.boardDest]);
    parts.push([" " + status.padEnd(c), STATUS_COLORS[status] ?? C.boardDest]);
    return parts.flatMap(([text, color]) => [...text].map((char) => [char, color])).slice(0, chars);
  }

  return {
    box,
    reset,
    update(dt) {
      timer -= dt;
      if (timer > 0) return;
      timer = 3.5;
      offset = (offset + 1) % ROUTES.length;
      for (let i = 1; i < rows.length; i++) {
        rows[i].route = ROUTES[(offset + i - 1) % ROUTES.length];
        rows[i].flipUntil = s.time + 0.5 + i * 0.12;
      }
    },
    /** Drawn over the wall, before anything on the floor. */
    draw(f) {
      const b = box();
      if (!b) return;
      const { chars, w, h, x, y } = b;
      const time = s.time;
      f.rect(x + 8, s.L.ceil, 1, y - s.L.ceil, C.gear);
      f.rect(x + w - 9, s.L.ceil, 1, y - s.L.ceil, C.gear);
      f.rect(x - 1, y - 1, w + 2, h + 2, C.boardFrame);
      f.rect(x, y, w, h, C.boardBg);
      rows.forEach((row, i) => {
        const flipping = time < row.flipUntil;
        const ry = y + 2 + i * 7;
        const blink = row.route[2] === "BOARDING" && Math.floor(time * 2) % 2;
        lineOf(row.route, chars).forEach(([char, color], c) => {
          if (flipping && char !== " " && Math.random() < 0.7) char = FLAP[Math.floor(Math.random() * FLAP.length)];
          const dim = blink && c >= chars - BOARD_COLUMNS[2];
          f.text(x + 2 + c * 4, ry, char, glow(dim ? mix(color, C.boardBg, 0.6) : color));
        });
        f.rect(x, ry + 5, w, 1, C.boardRule);
      });
      // A cat asleep on top of the board.
      drawCat(f, x + w - 16, y - 1, time);
    },
  };
}

/** The yellow sign to the offices. */
export function drawWayfinding(f, x, y) {
  const label = "← LAWFICE  LAMBFICE →";
  const w = textWidth(label) + 4;
  const x0 = Math.round(x - w / 2);
  f.rect(x0, y, w, 9, glow(C.glider));
  f.rect(x0, y + 8, w, 1, darken(C.glider, 0.25));
  f.text(x0 + 2, y + 2, label, C.black);
}

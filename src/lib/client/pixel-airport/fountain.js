// The fountain in the middle of the hall, seen from the front: a wide stone basin, a column with two
// bowls that spill water, a jet on top, benches on each side and trees in planters.

import { pick, mix } from "./frame.js";
import { C } from "./palette.js";
import { makeLook, drawSitterFront } from "./people.js";
import { drawBench, drawPottedTree } from "./props.js";

const BASIN_H = 8;

export function createFountain(s) {
  let drops = [];
  let ripples = [];
  let benches = [];
  let trees = [];
  let rim = [];
  const duck = { x: 0, dir: 1 };

  function build() {
    const { L } = s;
    const F = L.fountain;
    const r = s.random;
    const y = L.rows.mid + 2;
    benches = [-1, 1].map((side) => {
      const x0 = Math.round(F.x + side * 62 - 14);
      const seats = [0, 1, 2].map((i) => ({ x: x0 + 2 + i * 9, who: r() < 0.6 ? { look: makeLook(r, { bags: false }), prop: pick(r, ["laptop", "book", "phone", null, null, "noodles"]) } : null }));
      return { x0, y, seats };
    });
    trees = [-1, 1].map((side, i) => ({ x: Math.round(F.x + side * 40), y: L.rows.back + 1, seed: i * 7 + 3 }));
    // People sitting on the rim, facing us.
    rim = [-22, -12, 13, 21].filter(() => r() < 0.6).map((dx) => ({ x: F.x + dx - 3, look: makeLook(r, { bags: false }), prop: pick(r, ["phone", null, null, "book"]) }));
    duck.x = F.x - 18;
  }

  return {
    reset() {
      build();
      drops = [];
      ripples = [];
    },
    relayout() {
      build();
    },
    update(dt) {
      const F = s.L.fountain;
      const r = s.random;
      const top = F.y - BASIN_H;
      // A small jet on top that falls back into the top bowl, and water spilling over the edges
      // of each bowl into the one below.
      if (r() < dt * 30) drops.push({ x: F.x + (r() - 0.5) * 2, y: top - 27, vx: (r() - 0.5) * 6, vy: -14 - r() * 6, floor: top - 26 });
      for (const side of [-1, 1]) {
        if (r() < dt * 22) drops.push({ x: F.x + side * 5, y: top - 25, vx: side * (2 + r() * 2), vy: 0, floor: top - 14 });
        if (r() < dt * 28) drops.push({ x: F.x + side * 9, y: top - 14, vx: side * (3 + r() * 3), vy: 0, floor: top - 1 });
      }
      for (const d of drops) {
        d.x += d.vx * dt;
        d.vy += 70 * dt;
        d.y += d.vy * dt;
        if (d.y >= d.floor && d.vy > 0) {
          d.gone = true;
          if (d.floor === top - 1 && r() < 0.3) ripples.push({ x: d.x, r: 0 });
        }
      }
      drops = drops.filter((d) => !d.gone);
      for (const rp of ripples) rp.r += dt * 6;
      ripples = ripples.filter((rp) => rp.r < 4);
      duck.x += duck.dir * dt * 3;
      if (Math.abs(duck.x - F.x) > F.rx - 6) duck.dir = -Math.sign(duck.x - F.x);
    },
    draw(add) {
      const { L } = s;
      const F = L.fountain;
      const time = s.time;
      const top = F.y - BASIN_H;
      add(F.y, (f) => {
        // The water, seen over the far rim.
        for (let x = F.x - F.rx + 2; x <= F.x + F.rx - 2; x++) {
          const wave = Math.sin(x * 0.6 + time * 2) + Math.sin(x * 0.23 - time * 1.4);
          f.px(x, top - 2, wave > 1.2 ? C.poolLight : C.pool);
          f.px(x, top - 1, wave < -1.1 ? C.poolDeep : C.pool);
        }
        for (const rp of ripples) for (const side of [-1, 1]) f.px(rp.x + side * rp.r, top - 2, C.poolLight);
        // A duck paddling back and forth.
        const dx = Math.round(duck.x);
        f.rect(dx - 2, top - 4, 4, 2, C.white);
        f.px(duck.dir < 0 ? dx - 2 : dx + 1, top - 5, C.white);
        f.px(duck.dir < 0 ? dx - 3 : dx + 2, top - 5, C.beak);
        // The column with two bowls.
        f.rect(F.x - 2, top - 26, 4, 26, C.stone);
        f.rect(F.x + 1, top - 26, 1, 26, C.stoneDark);
        f.rect(F.x - 9, top - 14, 19, 2, C.stoneLight);
        f.rect(F.x - 8, top - 12, 17, 2, C.stone);
        f.rect(F.x - 6, top - 10, 13, 1, C.stoneDark);
        f.rect(F.x - 5, top - 25, 11, 2, C.stoneLight);
        f.rect(F.x - 4, top - 23, 9, 1, C.stoneDark);
        f.rect(F.x - 8, top - 15, 17, 1, mix(C.poolLight, C.spray, Math.sin(time * 4) * 0.5 + 0.5));
        f.rect(F.x - 4, top - 26, 9, 1, C.poolLight);
        for (const d of drops) f.px(d.x, d.y, d.vy < 0 ? C.white : (Math.round(d.y) & 1 ? C.spray : C.poolLight));
        // The basin: a rim on top and a stone face with panels.
        f.rect(F.x - F.rx - 1, top, F.rx * 2 + 3, 2, C.stoneLight);
        f.rect(F.x - F.rx, top + 2, F.rx * 2 + 1, BASIN_H - 2, C.stone);
        for (let x = F.x - F.rx + 6; x < F.x + F.rx - 3; x += 10) f.rect(x, top + 3, 6, BASIN_H - 4, mix(C.stone, C.stoneDark, 0.35));
        f.rect(F.x - F.rx, F.y - 1, F.rx * 2 + 1, 1, C.stoneDark);
        f.blendRect(F.x - F.rx - 1, F.y, F.rx * 2 + 3, 2, C.black, 0.2);
        for (const p of rim) drawSitterFront(f, p.x, top + 2, p.look, p.prop, time);
      });
      for (const t of trees) add(t.y, (f) => drawPottedTree(f, t.x, t.y, t.seed));
      for (const b of benches)
        add(b.y, (f) => {
          drawBench(f, b.x0, b.y, b.seats.length);
          for (const seat of b.seats) if (seat.who) drawSitterFront(f, seat.x, b.y - 1, seat.who.look, seat.who.prop, time);
        });
    },
    /** A coin lands in the water. */
    splash(x) {
      const F = s.L.fountain;
      ripples.push({ x, r: 0 });
      s.fx.burst(x, F.y - BASIN_H - 3, [C.spray, C.white], 5, { speed: 12, up: 14, gravity: 60, life: 0.4 });
    },
  };
}

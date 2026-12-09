// The shop in the wall right of the window, lamps by the fountain, the escalator down to the trains
// and a model plane on a pedestal.

import { pick, mix, lighten, glow } from "./frame.js";
import { C, SHIRT } from "./palette.js";
import { walkTo } from "./layout.js";
import { drawHangingSign } from "./hall.js";

export function createShops(s) {
  let shops = [];
  let lamps = [];
  let escalator = null;
  let riders = [];
  let model = null;

  function build() {
    const { L, H } = s;
    const { x0, x1 } = L.shop;
    shops = x1 - x0 > 12 ? [{ name: "TECH", tint: C.screen, door: x0 - 1, middle: Math.round((x0 + x1) / 2) }] : [];
    const F = L.fountain;
    lamps = [-1, 1].map((side) => [Math.round(F.x + side * 35), L.rows.mid + 3]);
    escalator = { x: L.trains.x, y: L.trains.y, w: 30, h: H - L.trains.y - 1 };
    model = s.W >= 440 ? { x: Math.round(L.cx - 112), y: L.rows.front } : null;
  }

  return {
    reset() {
      build();
      riders = [];
    },
    relayout() {
      build();
    },
    /** A wanderer goes into a shop and comes out with a bag. */
    visit(a, done) {
      const { L } = s;
      const shop = pick(s.random, shops);
      if (!shop) return done(a);
      const x = shop.door + 4;
      const y = L.floorY + 8;
      a.script = [
        ...walkTo(L, a, x - 3, y, s.random),
        { to: [shop.door + 2, L.floorY + 2] },
        { do: (b) => (b.hidden = true) },
        { wait: 2 + s.random() * 3 },
        { do: (b) => ((b.hidden = false), (b.look = { ...b.look, acc: null }), (b.hold = "snack"), (b.snackColor = pick(s.random, SHIRT)), s.fx.say(b, pick(s.random, ["NICE", "SALE!", "OOPS $$$"]), 1)) },
        { to: [x - 3, y + 4] },
        { do: (b) => done(b) },
      ];
    },
    /** A traveler takes the escalator down to the trains and is gone. */
    trains(a) {
      const e = escalator;
      const x = e.x + 11 + Math.round(s.random() * 6);
      a.script = [...walkTo(s.L, a, x, e.y + 2, s.random), { turn: "front" }, { do: (b) => riders.push(b) }];
    },
    update(dt) {
      for (const a of riders) {
        if (a.script.length) continue;
        a.y += 5 * dt;
        a.pose = "stand";
        a.face = "front";
        a.clipY = escalator.y + escalator.h;
        if (a.y - 16 > escalator.y + escalator.h) a.gone = true;
      }
      riders = riders.filter((a) => !a.gone);
    },
    draw(add) {
      const { L } = s;
      const time = s.time;
      for (const shop of shops) {
        add(L.floorY, (f) => drawHangingSign(f, shop.middle, L.floorY - 44, [shop.name], shop.tint));
      }
      for (const [x, y] of lamps) add(y, (f) => drawLamp(f, x, y, s.day < 0.5));
      add(escalator.y, (f) => drawEscalator(f, escalator, time));
      add(escalator.y + escalator.h, (f) => f.rect(escalator.x - 2, escalator.y + escalator.h, escalator.w + 4, 2, C.metal));
      if (model) add(model.y, (f) => {
        // A stone pedestal with a glass case and a model plane in it.
        f.blendRect(model.x - 8, model.y - 1, 17, 2, C.black, 0.25);
        f.rect(model.x - 6, model.y - 8, 13, 8, C.stone);
        f.rect(model.x - 7, model.y - 9, 15, 2, C.stoneLight);
        f.rect(model.x + 3, model.y - 7, 3, 7, C.stoneDark);
        drawModelPlane(f, model.x, model.y - 19 + Math.round(Math.sin(time * 1.2)), Math.sin(time * 0.4) < 0);
        f.blendRect(model.x - 7, model.y - 25, 15, 16, C.glass, 0.12);
        f.rect(model.x - 7, model.y - 25, 15, 1, C.metal);
        f.rect(model.x - 7, model.y - 25, 1, 16, C.metal);
        f.rect(model.x + 7, model.y - 25, 1, 16, C.metal);
      });
    },
    /** Lamps for the night light map. */
    lights() {
      return [
        ...lamps.map(([x, y]) => ({ x, y, r: 30, color: [1, 0.82, 0.55], power: 0.55 })),
        { x: escalator.x + 12, y: escalator.y - 4, r: 22, color: [0.3, 0.9, 0.85], power: 0.3 },
      ];
    },
  };
}

/** A model plane seen from the side, a little over a hand long. */
function drawModelPlane(f, x, y, flip) {
  f.sprite(x - 6, y, ["t..........", "tt.........", "tcccccccck.", ".bbbbbbbb..", "....nn....."], { t: C.tail, c: C.fuselage, b: C.fuselageShade, k: C.cockpit, n: C.wing }, flip, 11);
}

function drawLamp(f, x, y, on) {
  f.blendRect(x - 2, y, 5, 1, C.black, 0.3);
  f.rect(x, y - 22, 1, 22, C.metalDark);
  f.rect(x - 1, y - 1, 3, 1, C.metalDark);
  f.rect(x - 2, y - 25, 5, 3, on ? glow(C.lamp) : C.lamp);
  f.rect(x - 2, y - 26, 5, 1, C.metal);
  if (on) f.blendRect(x - 4, y - 27, 9, 7, C.lamp, 0.12);
}

function drawEscalator(f, e, time) {
  // A dark opening in the floor with steps running down toward us, and a sign.
  f.rect(e.x - 2, e.y - 1, e.w + 4, 2, C.metal);
  for (let y = e.y + 1; y < e.y + e.h; y++) {
    const t = (y - e.y) / e.h;
    f.rect(e.x, y, e.w, 1, mix(C.metalDark, C.black, 0.3 + t * 0.6));
    if ((y + Math.floor(time * 5)) % 3 === 0) f.rect(e.x + 2, y, e.w - 4, 1, mix(C.metal, C.black, 0.4 + t * 0.5));
  }
  f.rect(e.x + 1, e.y, 2, e.h, C.ink);
  f.rect(e.x + e.w - 3, e.y, 2, e.h, C.ink);
  // The sign stands beside the opening, clear of the benches.
  const sx = e.x - 29;
  f.rect(sx + 12, e.y - 1, 1, 8, C.metalDark);
  f.rect(sx, e.y - 9, 26, 8, C.boardBg);
  f.text(sx + 2, e.y - 7, "TRAINS", glow(C.screen));
  f.rect(sx, e.y - 9, 26, 1, lighten(C.boardBg, 0.3));
}

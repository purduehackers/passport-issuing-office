// The lounge on the rug at the bottom right: the Hack Night table, sofas, a piano,
// someone asleep on the floor and a dog.

import { pick, mix, darken, lighten } from "./frame.js";
import { C, STICKERS } from "./palette.js";
import { makeLook, drawBust, drawSitterFront, drawSeatsFront, drawLying, drawDog } from "./people.js";

const HACK_LINES = ["LGTM", "IT WORKS!", "MERGED!", "WHO BROKE MAIN", "ONE MORE BUG", "DEMO TIME", "NIT:", "IT COMPILES"];
const NOTES = [C.glider, C.neon, C.screen, C.white];

export function createLounge(s) {
  let hackers = [];
  let hackTimer = 4;
  let sofas = [];
  let napper = null;
  let dog = null;
  let pianist = null;
  let piano = null;
  let noteTimer = 0;
  let zTimer = 0;

  function build() {
    const { L, W, H } = s;
    const r = s.random;
    const h = L.lounge;
    hackers = [0, 1, 2].map((i) => ({
      look: { ...makeLook(r, { bags: false }), ...(i === 1 ? { shirt: C.black, ph: true } : {}) },
      x: h.x - 17 + i * 13,
      cheer: 0,
      sticker: [pick(r, STICKERS), pick(r, STICKERS)],
    }));
    // A second sofa and the piano only fit on wider screens.
    const wide = W >= 440;
    sofas = [
      { x: h.x + 30, y: h.y, count: 3 },
      ...(wide ? [{ x: h.x - 60, y: h.y, count: 3 }] : []),
    ].map((sofa) => ({
      ...sofa,
      people: Array.from({ length: sofa.count }, (_, i) => (r() < 0.6 ? { look: makeLook(r, { bags: false }), i, prop: pick(r, ["laptop", "book", "sleep", "phone", "cat", "noodles", null, "baby"]) } : null)).filter(Boolean),
    }));
    napper = { look: makeLook(r, { bags: false }), x: Math.min(L.glass[1] - 12, h.x + 100), y: H - 2 };
    dog = { x: h.x - 28, y: h.y, dir: 1, pose: "sit", phase: 0 };
    pianist = { look: makeLook(r, { bags: false }) };
    piano = wide ? { x: h.x + 64, y: h.y - 4 } : null;
  }

  return {
    reset() {
      build();
      hackTimer = 4;
    },
    relayout() {
      build();
    },
    /** A hacker at the table starts on homework. Returns them, or null when no one is free. */
    homework() {
      const free = hackers.filter((h) => !h.away && !h.look.ph);
      if (!free.length) return null;
      const h = pick(s.random, free);
      h.homework = true;
      return h;
    },
    /** The hacker leaves the table. Someone new sits down a while later. */
    take(h) {
      h.away = true;
      h.homework = false;
      hackTimer = 6;
      s.later(9, () => {
        h.look = makeLook(s.random, { bags: false });
        h.sticker = [pick(s.random, STICKERS), pick(s.random, STICKERS)];
        h.away = false;
      });
    },
    /** Someone at the table who is not `h`, for speech. */
    other(h) {
      return pick(s.random, hackers.filter((x) => x !== h && !x.away));
    },
    update(dt) {
      const { L } = s;
      const r = s.random;
      hackTimer -= dt;
      for (const h of hackers) h.cheer = Math.max(0, h.cheer - dt);
      // The table goes quiet while someone does homework.
      if (hackers.some((x) => x.homework)) hackTimer = Math.max(hackTimer, 3);
      if (hackTimer <= 0) {
        const h = pick(r, hackers.filter((x) => !x.away && !x.homework));
        const top = L.lounge.y - 10;
        if (r() < 0.35) {
          h.cheer = 1.6;
          s.fx.say({ x: h.x + 3, y: top - 14 }, "SHIP IT!", 1.4);
          s.fx.burst(h.x + 3, top - 10, STICKERS, 14, { speed: 40, up: 30, gravity: 50, life: 1.2 });
        } else s.fx.say({ x: h.x + 3, y: top - 8 }, pick(r, HACK_LINES), 1.4);
        hackTimer = 4 + r() * 5;
      }
      noteTimer -= dt;
      if (piano && noteTimer <= 0) {
        s.fx.float(piano.x + 4 + r() * 8, piano.y - 16, "note", pick(r, NOTES), 1.6);
        noteTimer = 0.35 + r() * 0.4;
      }
      zTimer -= dt;
      if (zTimer <= 0) {
        s.fx.float(napper.x + 3, napper.y - 8, "z", C.white, 2);
        for (const sofa of sofas) {
          const nap = sofa.people.find((p) => p.prop === "sleep");
          if (nap) s.fx.float(sofa.x + nap.i * 9 + 6, sofa.y - 20, "z", C.white, 2);
        }
        zTimer = 1.6;
      }
    },
    draw(add) {
      const { L } = s;
      const time = s.time;
      const h = L.lounge;
      add(h.y - 1, (f) => drawHackTable(f, h.x - 23, h.y, hackers, time));
      for (const sofa of sofas)
        add(sofa.y - 1, (f) => {
          drawSeatsFront(f, sofa.x, sofa.count, sofa.y);
          for (const p of sofa.people) drawSitterFront(f, sofa.x + p.i * 9, sofa.y, p.look, p.prop, time);
        });
      add(dog.y, (f) => drawDog(f, dog, time));
      add(napper.y, (f) => {
        f.rect(napper.x - 2, napper.y - 3, 5, 3, C.passport);
        drawLying(f, napper.x + 2, napper.y, napper.look);
      });
      if (piano) add(piano.y, (f) => drawPiano(f, piano.x, piano.y, pianist, time));
    },
  };
}

function drawPiano(f, x, y, pianist, time) {
  f.blendRect(x - 2, y, 24, 2, C.black, 0.3);
  // Upright piano seen from the side the player sits on, and the player on a stool.
  f.rect(x, y - 18, 16, 3, C.woodLight);
  f.rect(x, y - 15, 16, 9, C.woodDark);
  f.rect(x + 1, y - 14, 14, 1, C.wood);
  f.rect(x + 5, y - 20, 6, 3, C.white);
  f.px(x + 6, y - 19, C.black);
  f.px(x + 8, y - 19, C.black);
  f.rect(x, y - 6, 16, 2, C.pianoKey);
  for (let k = x + 1; k < x + 16; k += 2) f.px(k, y - 6, C.black);
  f.rect(x + 1, y - 4, 1, 4, C.woodDark);
  f.rect(x + 14, y - 4, 1, 4, C.woodDark);
  const bob = Math.floor(time * 4) % 2;
  drawBust(f, x + 5, y - 12 + bob, pianist.look, "back", 4);
  f.rect(x + 5, y - 2, 7, 2, C.woodDark);
  f.px(x + 4 + (Math.floor(time * 8) % 2) * 8, y - 6, pianist.look.skin);
}


function drawHackTable(f, x0, base, hackers, time) {
  const top = base - 10;
  // Hackers behind the table, lit by their screens.
  for (const h of hackers) {
    if (h.away) continue;
    const up = h.cheer > 0 ? 3 : h.homework ? -1 : Math.floor(time * 2 + h.x) % 7 === 0 ? 1 : 0;
    const look = h.homework ? h.look : { ...h.look, skin: mix(h.look.skin, C.laptop, 0.18) };
    const y = top - 11 - up;
    drawBust(f, h.x, y, look, "front", 4);
    if (h.cheer > 0) {
      const sleeve = darken(look.shirt, 0.18);
      f.line(h.x, y + 6, h.x - 1, y + 2, sleeve);
      f.line(h.x + 6, y + 6, h.x + 7, y + 2, sleeve);
      f.px(h.x - 1, y + 1, look.skin);
      f.px(h.x + 7, y + 1, look.skin);
    }
  }
  // Table.
  f.rect(x0, top, 46, 2, C.woodLight);
  f.rect(x0, top + 2, 46, 1, C.woodDark);
  f.rect(x0 + 2, top + 3, 1, base - top - 3, C.woodDark);
  f.rect(x0 + 43, top + 3, 1, base - top - 3, C.woodDark);
  // Laptop lids facing us, with stickers. Homework is a textbook and a worksheet.
  for (const h of hackers) {
    const lx = h.x;
    const ly = top - 5;
    if (h.homework) {
      f.rect(lx, ly + 1, 7, 4, C.book);
      f.rect(lx, ly + 1, 7, 1, lighten(C.book, 0.3));
      f.rect(lx + 2, ly + 2, 3, 1, C.white);
      f.rect(lx + 7, top - 1, 4, 1, C.white);
      f.px(lx + 8 + (Math.floor(time * 3) % 2), top - 2, C.woodLight);
      continue;
    }
    f.rect(lx, ly, 7, 5, C.metalDark);
    f.rect(lx, ly, 7, 1, C.metal);
    f.px(lx + 1, ly + 3, h.sticker[0]);
    f.px(lx + 5, ly + 1, h.sticker[1]);
    f.px(lx + 3, ly + 1, C.glider);
    f.px(lx + 4, ly + 2, C.glider);
    f.px(lx + 3, ly + 3, C.glider);
  }
  // Rubber duck, an energy drink and a little flag.
  f.rect(x0 + 41, top - 3, 3, 3, C.glider);
  f.px(x0 + 44, top - 2, C.beak);
  f.px(x0 + 42, top - 3, C.eye);
  f.rect(x0 + 1, top - 3, 2, 3, C.boarding);
  f.px(x0 + 1, top - 3, C.metal);
  f.rect(x0 - 2, top - 15, 1, 15, C.metal);
  f.rect(x0 - 1, top - 15, 6, 4, C.passport);
  f.px(x0 + 1, top - 14, C.glider);
  f.px(x0 + 2, top - 13, C.glider);
  f.px(x0 + 1, top - 12, C.glider);
  // Cables and a backpack under the table.
  f.rect(x0 + 6, base - 1, 30, 1, C.ink);
  f.rect(x0 + 34, base - 4, 4, 4, C.awning);
  f.rect(x0 + 34, base - 4, 4, 1, lighten(C.awning, 0.3));
}



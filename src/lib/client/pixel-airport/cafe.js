// The café kiosk at the left end of the window, with tables in front of it, a kids' corner
// with a slide and a ball pit, and vending machines by the window.

import { pick, mix, darken, lighten, textWidth, glow } from "./frame.js";
import { C, SHIRT } from "./palette.js";
import { makeLook, staffLook, drawBust, drawSitterFront } from "./people.js";
import { actor, moveToward } from "./actors.js";
import { walkTo } from "./layout.js";
import { drawDesk } from "./props.js";

const ORDERS = ["LATTE", "MOCHA", "TEA", "CHAI", "COFFEE", "OAT LATTE", "MATCHA"];
const SNACKS = [C.neon, C.glider, C.screen, C.boarding, C.book];

export function createCafe(s) {
  let barista = null;
  let line = [];
  let tables = [];
  let kids = [];
  let parent = null;
  let pit = null;
  let slide = null;
  let vend = null;
  const machine = { shake: 0, drop: -1, snack: C.neon, busy: false };

  function build() {
    const { L } = s;
    const r = s.random;
    const { x0, x1 } = L.cafe;
    const mid = Math.round((x0 + x1) / 2);
    barista = actor(staffLook(r, "barista"), mid - 3, L.rows.back - 2, { face: "front", state: "idle", t: 0, speed: 8 });
    // Tables in front.
    const rx = mid;
    const ry = L.rows.mid + 2;
    tables = [[-10, 0], [12, 0]].map(([dx, dy]) => {
      const t = { x: Math.round(rx + dx), y: Math.round(ry + dy), people: [] };
      if (r() < 0.8) t.people.push({ look: makeLook(r, { bags: false }), side: "back" });
      if (r() < 0.7) t.people.push({ look: makeLook(r, { bags: false }), side: "front", prop: pick(r, ["phone", "book", null]) });
      return t;
    });
    // Kids' corner on the checkered mat.
    const k = L.kids;
    pit = { x: k.x + 18, y: k.y, w: 20, balls: [] };
    for (let i = 0; i < 30; i++) pit.balls.push([pit.x - 9 + Math.floor(r() * 19), pit.y - 6 - Math.floor(r() * 2), pick(r, [C.ballA, C.ballB, C.ballC, C.white])]);
    slide = { x: k.x - 14, y: k.y + 1 };
    kids = [
      actor(makeLook(r, { kid: true }), slide.x, slide.y, { mode: "slide", t: r() * 4 }),
      actor(makeLook(r, { kid: true }), pit.x - 3, pit.y - 1, { mode: "pit", t: 0, face: "front" }),
    ];
    parent = { look: makeLook(r, { bags: false }), x: k.x - 2, y: k.y - 10 };
    // Vending machines against the window, by the arrivals door.
    const vx = L.vend;
    vend = { x: vx, y: Math.round(L.baseF(vx + 12) + 3) };
  }

  return {
    reset() {
      build();
      line = [];
    },
    relayout() {
      build();
    },
    /** A traveler wants a coffee. Calls `done(a)` when they have it. */
    join(a, done) {
      if (line.length >= 3) return done(a);
      const { L } = s;
      const mid = Math.round((L.cafe.x0 + L.cafe.x1) / 2);
      a.script = [...walkTo(L, a, mid + 20, L.rows.back + 14, s.random), { do: (b) => ((b.cafe = done), line.push(b)) }];
    },
    /** A traveler buys a snack from the vending machine. */
    vend(a, done) {
      if (machine.busy) return done(a);
      machine.busy = true;
      const stuck = s.random() < 0.45;
      a.script = [
        ...walkTo(s.L, a, vend.x + 3, vend.y + 7, s.random),
        { turn: "back" },
        { wait: 0.9 },
        ...(stuck ? [{ do: (b) => s.fx.say(b, "?", 0.9) }, { wait: 1.1 }, { do: (b) => ((machine.shake = 0.5), s.fx.say(b, "!!", 0.6)) }, { wait: 0.6 }] : []),
        { do: () => ((machine.drop = 0), (machine.snack = pick(s.random, SNACKS))) },
        { wait: 0.6 },
        { wait: 0.5, pose: "crouch" },
        { do: (b) => ((b.hold = "snack"), (b.snackColor = machine.snack), (b.pose = "stand"), (machine.busy = false), done(b)) },
      ];
    },
    update(dt) {
      const { L } = s;
      const r = s.random;
      const mid = Math.round((L.cafe.x0 + L.cafe.x1) / 2);
      // Customers line up along the counter, facing it.
      line.forEach((a, i) => {
        if (a.script.length) return;
        const x = mid - 3 + i * 9;
        const y = L.rows.back + 9 + i * 2;
        if (moveToward(a, x, y, a.speed * dt)) {
          a.pose = "stand";
          a.face = "back";
        }
      });
      const b = barista;
      b.t += dt;
      const first = line[0];
      const ready = first && !first.script.length && Math.abs(first.x - (mid - 3)) < 0.5;
      const machineX = L.cafe.x0 + 7;
      const counterTop = L.rows.back + 4 - 11;
      if (b.state === "idle" && ready) {
        s.fx.say(first, pick(r, ORDERS), 1.4);
        b.state = "brew";
        b.t = 0;
        b.script = [{ to: [machineX - 3, L.rows.back - 2] }, { turn: "side", dir: -1 }];
      } else if (b.state === "brew") {
        if (!b.script.length && Math.floor(b.t * 5) !== Math.floor((b.t - dt) * 5)) s.fx.float(machineX - 1 + r() * 3, counterTop - 8, "puff", C.steam, 0.9);
        if (b.t > 3) {
          b.state = "serve";
          b.t = 0;
          b.script = [{ to: [mid - 3, L.rows.back - 2] }, { turn: "front" }];
        }
      } else if (b.state === "serve" && !b.script.length && b.t > 0.5) {
        b.state = "idle";
        if (first) {
          line.shift();
          first.hold = "cup";
          s.fx.say(first, pick(r, ["THANKS!", "TY!", "YUM"]), 1);
          first.cafe(first);
        }
      }
      machine.shake = Math.max(0, machine.shake - dt);
      if (machine.drop >= 0) {
        machine.drop += dt;
        if (machine.drop > 0.5) machine.drop = -1;
      }
      // Kids play.
      for (const k of kids) {
        k.t += dt;
        if (k.mode === "slide") {
          const t = k.t % 5;
          const { x: sx, y: sy } = slide;
          if (t < 1.5) {
            k.x = sx;
            k.y = sy - Math.round(t * 5);
            k.face = "back";
            k.pose = "walk";
            k.phase += dt * 8;
          } else if (t < 2.2) {
            k.x = sx + 1;
            k.y = sy - 8;
            k.face = "front";
            k.pose = "stand";
          } else if (t < 3) {
            const u = (t - 2.2) / 0.8;
            k.x = sx + 2 + u * 14;
            k.y = sy - 8 + u * 8;
            k.face = "side";
            k.dir = 1;
            k.pose = "stand";
            if (u > 0.9 && !k.cheered) {
              k.cheered = true;
              s.fx.say(k, pick(r, ["WHEE!", "AGAIN!", "YAY"]), 0.9);
            }
          } else {
            k.cheered = false;
            moveToward(k, sx, sy, 10 * dt);
          }
        } else {
          k.dy = -Math.abs(Math.sin(k.t * 4)) * 3;
          if (Math.floor((k.t * 4) / Math.PI) !== Math.floor(((k.t - dt) * 4) / Math.PI)) s.fx.burst(k.x + 3, pit.y - 4, [C.ballA, C.ballB, C.ballC], 2, { speed: 20, up: 14, gravity: 60, life: 0.5 });
          k.pose = "cheer";
        }
      }
    },
    draw(add) {
      const { L } = s;
      const time = s.time;
      const { x0, x1 } = L.cafe;
      const mid = Math.round((x0 + x1) / 2);
      const base = L.rows.back + 4;
      add(L.rows.back - 4, (f) => {
        // The back of the kiosk: shelves of cups, a menu board, an awning on poles and the neon sign.
        f.rect(x0 + 2, base - 30, x1 - x0 - 4, 19, C.woodDark);
        for (const y of [base - 24, base - 17]) f.rect(x0 + 2, y, x1 - x0 - 4, 1, C.woodLight);
        for (let x = x0 + 3; x < x1 - 2; x += 3) {
          f.px(x, base - 25, C.white);
          f.px(x + 1, base - 18, SHIRT[x % SHIRT.length]);
        }
        f.rect(mid - 6, base - 29, 12, 9, C.woodLight);
        f.rect(mid - 5, base - 28, 10, 7, C.ink);
        for (let i = 0; i < 6; i++) f.px(mid - 4 + ((i * 3) % 8), base - 27 + ((i * 5) % 6), C.white);
        f.rect(x0, base - 36, 1, 25, C.metalDark);
        f.rect(x1 - 1, base - 36, 1, 25, C.metalDark);
        for (let x = x0 - 2; x <= x1 + 1; x++) {
          const stripe = Math.floor((x - x0) / 5) % 2 ? C.awningLight : C.awning;
          f.rect(x, base - 38, 1, 5, stripe);
          if ((x - x0) % 5 < 3) f.px(x, base - 33, stripe);
        }
        drawNeon(f, mid, base - 49, time);
      });
      add.actor(barista, { ground: false });
      const machineX = x0 + 7;
      add(base, (f) => {
        drawDesk(f, x0 + 1, base, x1 - x0 - 2, C.wood, C.woodLight);
        // Espresso machine and cups on the counter.
        const y = base - 11;
        f.rect(machineX - 3, y - 6, 7, 6, C.chrome);
        f.rect(machineX - 3, y - 6, 7, 1, C.white);
        f.rect(machineX - 2, y - 4, 5, 2, C.metalDark);
        f.px(machineX + 2, y - 5, glow(barista.state === "brew" ? C.navRed : C.navGreen));
        const cx = mid + 6;
        for (let i = 0; i < 3; i++) f.rect(cx, y - 2 - i * 2, 3, 2, i % 2 ? C.white : mix(C.white, C.steam, 0.5));
        if (barista.state === "serve") {
          f.rect(mid - 1, y - 2, 2, 2, C.white);
          f.px(mid - 1, y - 4, C.steam);
        }
      });
      for (const t of tables) {
        const front = t.people.find((p) => p.side === "front");
        const back = t.people.find((p) => p.side === "back");
        if (front) add(t.y - 2, (f) => drawSitterFront(f, t.x - 3, t.y - 1, front.look, front.prop, time));
        add(t.y, (f) => drawTable(f, t.x, t.y, time));
        if (back) add(t.y + 4, (f) => {
          drawBust(f, t.x - 3, t.y - 11, back.look, "back", 4);
          f.rect(t.x - 4, t.y - 3, 9, 4, C.woodDark);
          f.rect(t.x - 4, t.y - 3, 9, 1, C.wood);
        });
      }
      // Kids' corner.
      add(slide.y + 1, (f) => drawSlide(f, slide.x, slide.y));
      add(pit.y, (f) => {
        // The ball pit: a low padded box full of balls.
        for (const [x, y, color] of pit.balls) f.px(x, y, color);
        f.rect(pit.x - pit.w / 2, pit.y - 5, pit.w, 5, C.ballB);
        f.rect(pit.x - pit.w / 2, pit.y - 5, pit.w, 1, lighten(C.ballB, 0.3));
        f.rect(pit.x - pit.w / 2, pit.y - 1, pit.w, 1, darken(C.ballB, 0.35));
      });
      for (const kid of kids) add.actor(kid, { ground: kid.mode !== "pit" });
      add(parent.y + 2, (f) => {
        drawSitterFront(f, parent.x, parent.y + 3, parent.look, "phone", time);
        f.rect(parent.x - 2, parent.y - 2, 11, 2, C.woodLight);
        f.rect(parent.x - 2, parent.y, 1, 3, C.woodDark);
        f.rect(parent.x + 8, parent.y, 1, 3, C.woodDark);
      });
      add(vend.y, (f) => {
        drawVending(f, vend.x, vend.y, machine, time);
        drawVending(f, vend.x + 13, vend.y + 1, { shake: 0, drop: -1 }, time + 3);
      });
    },
  };
}

function drawNeon(f, x, y, time) {
  const label = "COFFEE";
  const tw = textWidth(label);
  const x0 = Math.round(x - tw / 2) - 2;
  const lit = !(Math.sin(time * 13) > 0.97 || (time % 9 > 8.6 && Math.floor(time * 20) % 2));
  f.rect(x0 + 2, y - 4, 1, 4, C.gear);
  f.rect(x0 + tw + 1, y - 4, 1, 4, C.gear);
  f.rect(x0, y, tw + 4, 9, C.boardBg);
  if (lit) f.blendRect(x0 - 1, y - 1, tw + 6, 11, C.neon, 0.15);
  f.text(x0 + 2, y + 2, label, lit ? glow(C.neon) : C.neonGlow);
}

function drawTable(f, x, y, time) {
  f.blendRect(x - 4, y, 9, 2, C.black, 0.3);
  f.rect(x, y - 5, 1, 5, C.metalDark);
  f.ellipse(x + 0.5, y - 6, 6, 2.6, (_px, py) => (py > y - 6 ? C.woodDark : C.woodLight));
  f.px(x - 2, y - 7, C.white);
  f.px(x + 3, y - 6, C.white);
  if (Math.floor(time * 2 + x) % 3 === 0) f.px(x - 2, y - 9, C.steam);
}


function drawSlide(f, x, y) {
  // Ladder on the left, platform, and the slide down to the right.
  f.blendRect(x - 2, y, 22, 2, C.black, 0.25);
  f.rect(x - 1, y - 10, 1, 10, C.metal);
  f.rect(x + 4, y - 10, 1, 10, C.metal);
  for (let yy = y - 9; yy < y; yy += 3) f.rect(x, yy, 4, 1, C.metal);
  f.rect(x - 1, y - 11, 7, 2, C.boarding);
  for (let i = 0; i < 15; i++) {
    const sx = x + 5 + i;
    const sy = y - 10 + Math.round((i * 9) / 14);
    f.px(sx, sy, C.slide);
    f.px(sx, sy + 1, darken(C.slide, 0.3));
  }
  f.rect(x + 12, y - 5, 1, 5, C.metalDark);
}


function drawVending(f, x0, base, machine, time) {
  const x = x0 + (machine.shake > 0 ? (Math.floor(time * 30) % 2 ? 1 : -1) : 0);
  const top = base - 22;
  const body = C.rope;
  f.rect(x, top, 12, 22, body);
  f.rect(x, top, 12, 1, lighten(body, 0.3));
  f.rect(x + 11, top, 1, 22, darken(body, 0.3));
  f.rect(x + 1, top + 2, 7, 13, C.belt);
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 3; c++) f.px(x + 2 + c * 2, top + 3 + r * 3, SHIRT[(r * 3 + c) % SHIRT.length]);
  f.blendRect(x + 1, top + 2, 7, 13, C.glass, 0.12);
  f.rect(x + 9, top + 3, 1, 1, glow(C.glider));
  f.rect(x + 9, top + 5, 1, 4, C.ink);
  f.rect(x + 9, top + 10, 1, 1, glow(C.navGreen));
  f.rect(x + 2, top + 17, 6, 2, C.black);
  if (machine.drop >= 0) {
    const t = machine.drop / 0.5;
    f.px(x + 4, top + 6 + Math.round(t * 11), machine.snack);
  }
  f.rect(x + 1, top + 1, 10, 1, glow(C.screen));
}



// The people passing through: travelers on their way to the gate, arrivals heading out,
// people wandering about, and now and then something bigger, like the flight crew or a tour group.
// Also the janitor and the people who slip on the wet floor, a roomba and pigeons.

import { pick, mix, darken, lighten, glow, rgb } from "./frame.js";
import { C, BALLOONS } from "./palette.js";
import { makeLook, staffLook, drawActor, drawCarried, drawDog, drawDuckling, drawPigeon } from "./people.js";
import { actor } from "./actors.js";
import { walk, walkTo } from "./layout.js";
import { drawWetSign, drawRoomba, drawBalloon } from "./props.js";

const ENTRANCES = ["botL", "botR", "left", "right", "trains"];
const DOORS = ["botL", "botR", "left", "right", "trains", "trains"];
const EVENTS = ["crew", "runner", "tour", "buggy", "scrubber", "ducks", "dog", "balloon", "deport"];

export function createCrowd(s) {
  let timers = {};
  let event = null;
  let bag = [];
  let janitor = null;
  let roomba = null;
  let pigeons = [];
  let balloons = [];
  let trail = [];

  const node = (k) => s.L.nodes.pos[k];
  const spawn = (look, [x, y], extra) => {
    const a = actor(look, x, y, { speed: 11 + s.random() * 6, phase: s.random() * 3, ...extra });
    s.people.push(a);
    return a;
  };
  const leave = (a) => {
    const to = pick(s.random, ENTRANCES);
    if (to === "trains") a.script.push({ do: (b) => s.shops.trains(b) });
    else a.script.push(...walk(s.L, a, to, s.random), { do: (b) => (b.gone = true) });
  };
  const entrance = () => node(pick(s.random, DOORS));

  function departing() {
    const r = s.random;
    const roll = r();
    const look = roll < 0.05 ? { kind: "duck" } : roll < 0.09 ? { kind: "robot" } : makeLook(r);
    const a = spawn(look, entrance());
    if (look.kind === "duck") a.speed = 9;
    if (look.acc === "suitcase") s.checkin.join(a);
    else s.control.join(a);
  }

  function arriving() {
    const r = s.random;
    const L = s.L;
    const count = 1 + Math.floor(r() * 3);
    for (let i = 0; i < count; i++) {
      s.bridges.arrive(i * 1.3, () => {
        const a = spawn(makeLook(r, { bags: false }), [L.arrivals - 3, L.base(L.arrivals) + 1]);
        a.look.acc = r() < 0.4 ? "backpack" : null;
        a.look.acc = r() < 0.5 ? "suitcase" : a.look.acc;
        a.script = [{ to: [L.arrivals - 3 + (r() - 0.5) * 6, L.base(L.arrivals) + 12] }];
        leave(a);
      });
    }
  }

  function wanderer() {
    const r = s.random;
    const L = s.L;
    const kid = r() < 0.15;
    const a = spawn(makeLook(r, { kid, bags: r() < 0.5 }), entrance());
    if (kid) a.speed = 15;
    const plans = ["cafe", "coin", "selfie", "vend", "stroll", "pass", "cafe", "shop", "shop"];
    const plan = pick(r, plans);
    const next = (b) => leave(b);
    const F = L.fountain;
    if (plan === "cafe") s.cafe.join(a, next);
    else if (plan === "shop") s.shops.visit(a, next);
    else if (plan === "vend") s.cafe.vend(a, next);
    else if (plan === "coin" || plan === "selfie") {
      const x = Math.round(F.x - 16 + r() * 28);
      const y = F.y + F.ry + (plan === "coin" ? 3 : 10);
      a.script = [...walkTo(L, a, x, y, r)];
      if (plan === "coin") {
        a.script.push({ turn: "back" }, { wait: 0.6 }, { do: (b) => toss(b) }, { wait: 1.4 }, { do: (b) => s.fx.say(b, pick(r, ["WISH!", "PLEASE", "LUCK!"]), 1.1) }, { wait: 0.8 });
      } else {
        a.script.push({ turn: "front" }, { do: (b) => (b.hold = "camera") }, { wait: 1 }, {
          do: (b) => s.fx.burst(b.x + 3, b.y - 13, [C.white], 1, { speed: 0, up: 0, gravity: 0, life: 0.15, kind: "flash" }),
        }, { wait: 0.6 }, { do: (b) => ((b.hold = null), s.fx.say(b, pick(r, ["CHEESE", "NICE", "POSTED"]), 1)) });
      }
      a.script.push({ do: next });
    } else if (plan === "stroll") {
      const start = Math.floor(r() * 8);
      const dir = r() < 0.5 ? 1 : -1;
      a.script = [...walk(L, a, "r" + start, r)];
      for (let i = 1; i <= 4; i++) a.script.push({ to: node("r" + ((start + dir * i + 16) % 8)) });
      a.script.push({ do: next });
    } else {
      a.script = [];
      leave(a);
    }
  }

  function toss(a) {
    const F = s.L.fountain;
    const tx = a.x + 3;
    const ty = F.y + 2;
    const coin = { x: a.x + 3, y: a.y - 12 };
    s.fx.burst(coin.x, coin.y, [C.glider], 1, { speed: 0, up: 25, gravity: 50, life: 0.9 });
    s.later(0.9, () => s.fountain.splash(tx, ty));
  }

  /** Someone walks across the janitor's wet patch, slips, lies there a moment and gets up again. */
  function slip() {
    const r = s.random;
    const L = s.L;
    const [, b, y0] = janitor.area;
    const dir = r() < 0.5 ? 1 : -1;
    const y = y0 + 2;
    const at = b + 4 - dir * 5;
    const a = spawn(makeLook(r, { bags: false }), node(dir > 0 ? "botL" : "botR"), { speed: 13 });
    a.look.acc = r() < 0.4 ? "backpack" : null;
    const splash = (p, n) => s.fx.burst(p.x + 3, y - 1, [C.water, C.spray], n, { speed: 30, up: 14, gravity: 60, life: 0.5 });
    a.script = [
      ...walkTo(L, a, at - dir * 22, y, r),
      { to: [at, y] },
      {
        do: (p) => {
          p.slipAt = s.time;
          p.slipX = p.x;
          p.dir = dir;
          p.face = "side";
          s.fx.say(p, pick(r, ["WHOA!", "UH OH", "AAAH!"]), 0.7);
          splash(p, 5);
        },
      },
      {
        until: (p) => {
          const t = Math.min(1, (s.time - p.slipAt) / 0.5);
          p.x = p.slipX + dir * t * 10;
          p.dy = -Math.sin(t * Math.PI) * 5;
          return t >= 1;
        },
        pose: "slip",
      },
      {
        do: (p) => {
          p.dy = 0;
          splash(p, 8);
          s.fx.say(p, pick(r, ["OOF!", "OUCH", "MY BACK"]), 1.2);
          s.later(1.3, () => s.fx.say(janitor, pick(r, ["WET FLOOR!", "TOLD YOU", "THE SIGN!"]), 1.3));
        },
      },
      { wait: 2.8, pose: "down" },
      { do: (p) => s.fx.say(p, pick(r, ["I'M OK!", "NOBODY SAW", "WHO PUT THAT"]), 1.3) },
      { wait: 0.8, pose: "stand" },
      { do: (p) => leave(p) },
    ];
  }

  // -------------------------------------------------------------------------
  // Events

  function start(kind) {
    const r = s.random;
    const L = s.L;
    const gate = (a) => [...walk(L, a, "pp", r), ...s.control.staffWay()];
    if (kind === "crew") {
      const roles = ["pilot", "attendant", "attendant", "pilot"].slice(0, 2 + Math.floor(r() * 3));
      const actors = roles.map((role, i) => {
        const a = spawn(staffLook(r, role, { acc: "suitcase", bag: role === "pilot" ? C.black : darken(C.passport, 0.2) }), [node("right")[0] + i * 12, node("right")[1]], { speed: 13 });
        a.script = gate(a);
        return a;
      });
      return { actors };
    }
    if (kind === "runner") {
      const a = spawn(makeLook(r), node(pick(r, ["botL", "left"])), { speed: 32, run: true });
      a.look.acc = "backpack";
      a.script = [{ do: (b) => s.fx.say(b, pick(r, ["WAIT!", "HOLD IT!", "SORRY!"]), 1.6) }, ...gate(a)];
      return { actors: [a] };
    }
    if (kind === "tour") {
      const from = node("botR");
      const guide = spawn(staffLook(r, "guide"), from, { speed: 10, hold: "flag" });
      const loop = [2, 3, 4, 5, 6, 7, 0, 1, 2].map((i) => node("r" + i));
      guide.script = [...walk(L, guide, "r1", r), ...loop.map((p) => ({ to: p })), { do: (b) => s.fx.say(b, pick(r, ["BORA GENTE!", "VAMOS!", "THIS WAY!"]), 1.4) }];
      leave(guide);
      guide.flag = true;
      const actors = [guide];
      const n = 3 + Math.floor(r() * 3);
      for (let i = 0; i < n; i++) {
        const a = spawn(makeLook(r, { kid: r() < 0.15 }), [from[0] + (i % 2) * 5, from[1] + 6 + i * 6], { speed: 10 });
        if (r() < 0.4) a.hold = "camera";
        a.script = [{ wait: 0.7 * (i + 1) }, ...guide.script.filter((st) => st.to).map((st) => ({ to: [st.to[0] + (r() - 0.5) * 8, st.to[1] + (r() - 0.5) * 4] })), { do: (b) => (b.gone = true) }];
        actors.push(a);
      }
      return { actors };
    }
    if (kind === "deport") {
      // Homework at Hack Night is not allowed. A police officer carries the culprit to the gate.
      const h = s.lounge.homework();
      if (!h) return { actors: [] };
      const seat = { x: h.x + 3, y: L.lounge.y - 24 };
      const carried = { x: 0, y: 0, top: 19, mid: -2, follow: null };
      const ty = L.lounge.y - 13;
      const cop = spawn(staffLook(r, "police"), [s.W + 10, ty], { speed: 30, run: true, sideOnly: true });
      s.later(0.3, () => s.fx.say(seat, pick(r, ["JUST ONE PSET", "QUICK HOMEWORK", "MA 261 HW..."]), 2.2));
      cop.script = [
        { wait: 1.5 },
        { do: (b) => s.later(0.8, () => s.fx.say(b, "STOP RIGHT THERE!", 1.6)) },
        { to: [h.x + 9, ty] },
        { do: (b) => (b.run = false) },
        { turn: "side", dir: -1 },
        { do: (b) => s.fx.say(b, "HOMEWORK?!", 1.2) },
        { wait: 1.3 },
        { do: (b) => s.fx.say(b, "NOT AT HACK NIGHT!", 1.4) },
        { wait: 1.5 },
        {
          do: (b) => {
            const other = s.lounge.other(h);
            s.lounge.take(h);
            b.carry = h.look;
            b.hold = "carry";
            b.speed = 12;
            carried.follow = b;
            s.fx.say(carried, pick(r, ["IT'S DUE AT 11:59!", "BUT MY GRADE!", "NOOO!"]), 1.8);
            if (other) s.later(2.2, () => s.fx.say({ x: other.x + 3, y: L.lounge.y - 24 }, pick(r, ["RULES ARE RULES", "SHIP IT!", "BYE!"]), 1.6));
            s.later(4, () => s.fx.say(carried, pick(r, ["MY GPA!", "ONE MORE PROBLEM!", "I'LL CODE! I'LL CODE!"]), 1.8));
            b.script.push({ to: node("pp") }, ...s.control.staffWay(), { do: () => s.enterGate(carried) });
          },
        },
      ];
      return { actors: [cop], carried };
    }
    if (kind === "dog") {
      const handler = spawn(staffLook(r, "guard"), node("left"), { speed: 10, hold: "leash" });
      const dog = { x: handler.x, y: handler.y, dir: 1, phase: 0, pose: "walk", sniff: false, follow: handler };
      handler.script = [...walk(L, handler, "r3", r), { do: () => ((dog.sniff = true), (dog.pose = "stand")) }, { wait: 1.6 }, { do: (b) => ((dog.sniff = false), s.fx.say(b, "GOOD DOG", 1)) }];
      leave(handler);
      return { actors: [handler], dog };
    }
    if (kind === "balloon") {
      const from = node(pick(r, ["botL", "botR"]));
      const parent = spawn(makeLook(r), from, { speed: 9 });
      const kid = spawn(makeLook(r, { kid: true }), [from[0] + 8, from[1] + 2], { speed: 9, hold: "balloon", balloon: pick(r, BALLOONS) });
      const path = walk(L, parent, pick(r, ["r0", "r4"]), r);
      parent.script = [...path, { wait: 2.4, pose: "point" }];
      kid.script = [...path.map((st) => ({ to: [st.to[0] + 7, st.to[1] + 2] })), {
        do: (b) => {
          b.hold = null;
          balloons.push({ x: b.x + 5, y: b.y - 16, color: b.balloon, vy: -9, phase: r() * 6 });
          s.fx.say(b, pick(r, ["MY BALLOON!", "WAAH", "NOOO"]), 1.6);
        },
      }, { wait: 2.4 }];
      leave(parent);
      kid.script.push(...parent.script.slice(path.length + 1).map((st) => (st.to ? { to: [st.to[0] + 7, st.to[1] + 2] } : st)));
      return { actors: [parent, kid] };
    }
    // Vehicles drive along the front lane.
    const y = L.rows.laneB + 4;
    const dir = r() < 0.5 ? 1 : -1;
    const x = dir > 0 ? -26 : s.W + 8;
    if (kind === "buggy") {
      const v = { kind, x, y, dir, speed: 17, driver: staffLook(r, "crew"), rider: { ...makeLook(r), hair: C.white }, top: 19, mid: 9 };
      s.fx.say(v, "BEEP BEEP", 1.2);
      return { vehicles: [v] };
    }
    if (kind === "scrubber") return { vehicles: [{ kind, x, y, dir, speed: 6, driver: staffLook(r, "janitor") }] };
    // Ducks.
    const v = { kind: "ducks", x: s.W + 4, y, dir: -1, speed: 7, count: 3 + Math.floor(r() * 3), look: { kind: "duck" }, phase: 0, top: 10, mid: 3 };
    s.fx.say(v, "QUACK", 1.2);
    return { vehicles: [v] };
  }

  function updateEvent(e, dt) {
    const c = e.carried;
    if (c?.follow) {
      c.x = c.follow.x;
      c.y = c.follow.y;
      c.gone = c.follow.gone;
    }
    for (const v of e.vehicles ?? []) {
      v.x += v.dir * v.speed * dt;
      if (v.kind === "scrubber" && s.random() < dt * 20) trail.push({ x: v.x + (v.dir > 0 ? 1 : 10), y: v.y, life: 1 });
      if (v.kind === "ducks") v.phase += v.speed * dt * 1.05;
      if (v.x < -60 || v.x > s.W + 60) v.gone = true;
    }
    if (e.dog) {
      const d = e.dog;
      const h = d.follow;
      if (!d.sniff) {
        const tx = h.x + (h.face === "side" ? -h.dir * 9 : 0);
        const ty = h.y + (h.face === "side" ? 2 : h.face === "back" ? 6 : -4);
        const before = [d.x, d.y];
        d.x += (tx - d.x) * Math.min(1, dt * 5);
        d.y += (ty - d.y) * Math.min(1, dt * 5);
        if (Math.abs(d.x - before[0]) > 0.01) d.dir = d.x > before[0] ? 1 : -1;
        d.phase += Math.hypot(d.x - before[0], d.y - before[1]) * 0.5;
        d.pose = Math.hypot(d.x - before[0], d.y - before[1]) > 0.02 ? "walk" : "stand";
      }
    }
    return (e.actors ?? []).every((a) => a.gone) && (e.vehicles ?? []).every((v) => v.gone);
  }

  return {
    reset() {
      const L = s.L;
      const r = s.random;
      timers = { dep: 0.5, arr: 3, wander: 1, event: 10, slip: 20 + r() * 10 };
      event = null;
      bag = [];
      balloons = [];
      trail = [];
      const jx = Math.round(L.fountain.x - 70);
      const jy = L.rows.laneB - 2;
      janitor = spawn(staffLook(r, "janitor"), [jx, jy], { hold: "mop", speed: 5, area: [jx - 10, jx + 12, jy] });
      roomba = { x: L.fountain.x + 30, y: L.rows.laneB + 6, dir: 1, pause: 0 };
      const px = L.glass[0] + 30;
      const py = L.rows.laneA + 2;
      pigeons = [0, 1, 2].map((i) => ({ x: px - 8 + i * 10, y: py + (i % 2) * 3, dir: i % 2 ? -1 : 1, state: "peck", seed: i * 7, t: r() * 3 }));
    },
    update(dt) {
      const r = s.random;
      timers.dep -= dt;
      if (timers.dep <= 0) {
        departing();
        timers.dep = 1.4 + r() * 2;
      }
      timers.arr -= dt;
      if (timers.arr <= 0) {
        arriving();
        timers.arr = 7 + r() * 5;
      }
      timers.wander -= dt;
      if (timers.wander <= 0) {
        wanderer();
        timers.wander = 1.6 + r() * 2.4;
      }
      timers.slip -= dt;
      if (timers.slip <= 0) {
        slip();
        timers.slip = 40 + r() * 30;
      }
      if (event) {
        if (updateEvent(event, dt)) {
          event = null;
          timers.event = 7 + r() * 8;
        }
      } else {
        timers.event -= dt;
        if (timers.event <= 0) {
          if (!bag.length) bag = EVENTS.slice().sort(() => r() - 0.5);
          event = start(bag.pop());
        }
      }

      // The janitor mops back and forth and rests now and then.
      if (!janitor.script.length) {
        const [a, b, y] = janitor.area;
        janitor.script = [{ to: [b, y] }, { to: [a, y] }, { to: [b, y] }, { to: [a + 8, y] }, { turn: "front" },
          { do: (j) => r() < 0.5 && s.fx.say(j, pick(r, ["PHEW", "SHINY", "WET FLOOR!"]), 1.2) }, { wait: 1.6 + r() * 2 }];
      }

      // Balloons drift up and away over the glass.
      for (const b of balloons) {
        b.y += b.vy * dt;
        b.x += Math.sin(s.time * 1.3 + b.phase) * dt * 3;
      }
      balloons = balloons.filter((b) => b.y > -30);
      for (const t of trail) t.life -= dt * 0.12;
      trail = trail.filter((t) => t.life > 0);

      // Pigeons peck until someone comes close.
      for (const p of pigeons) {
        p.t -= dt;
        if (p.state === "fly") {
          const dx = p.tx - p.x;
          p.x += Math.sign(dx) * Math.min(Math.abs(dx), 40 * dt);
          const u = Math.min(1, Math.abs(p.x - p.sx) / Math.max(1, Math.abs(p.tx - p.sx)));
          p.y = p.groundY - Math.sin(u * Math.PI) * 16;
          p.dir = dx > 0 ? 1 : -1;
          if (Math.abs(dx) < 0.5) {
            p.state = "peck";
            p.y = p.groundY;
            p.t = 1 + r() * 2;
          }
          continue;
        }
        const scared = [...s.people, roomba].some((t) => !t.gone && Math.abs(t.x + 3 - (p.x + 3)) < 10 && Math.abs(t.y - p.y) < 5);
        if (scared) {
          p.state = "fly";
          p.sx = p.x;
          p.groundY = p.y;
          let tx = p.x + (r() < 0.5 ? -1 : 1) * (25 + r() * 35);
          if (tx < 6 || tx > s.W * 0.45) tx = p.x - (tx - p.x);
          p.tx = Math.max(6, Math.min(s.W - 12, tx));
          continue;
        }
        if (p.t <= 0) {
          p.state = p.state === "peck" ? "walk" : "peck";
          p.t = 0.8 + r() * 2.5;
          if (p.state === "walk") p.dir = r() < 0.5 ? -1 : 1;
        }
        if (p.state === "walk") p.x = Math.max(4, Math.min(s.W - 10, p.x + p.dir * 4 * dt));
      }

      // The roomba wanders the open floor below the fountain.
      if (roomba.pause > 0) roomba.pause -= dt;
      else {
        roomba.x += roomba.dir * 7 * dt;
        const lo = s.L.fountain.x + 14;
        const hi = s.L.fountain.x + 70;
        if (roomba.x < lo || roomba.x > hi || r() < dt * 0.08) {
          roomba.dir *= -1;
          roomba.x = Math.max(lo, Math.min(hi, roomba.x));
          roomba.pause = 0.6;
          roomba.y = s.L.rows.laneB + 2 + Math.floor(r() * 8);
        }
      }
    },
    floor(f) {
      // The janitor's wet patch and the scrubber's shiny trail.
      const [a, b, y] = janitor.area;
      for (let x = a - 4; x < b + 10; x += 1) if ((x * 7 + y) % 5 === 0) f.blendRect(x, y - 3 + ((x * 3) % 6), 3, 1, C.water, 0.25);
      for (const t of trail) for (let i = 0; i < 9; i++) if ((i + Math.round(t.x)) % 2 === 0) f.blend(Math.round(t.x) + i, Math.round(t.y) - 1, C.floorShine, 0.5 * t.life);
    },
    draw(add) {
      const time = s.time;
      const [a, , y] = janitor.area;
      add(y - 4, (f) => drawWetSign(f, a - 9, y - 4));
      add(roomba.y, (f) => drawRoomba(f, roomba, time));
      for (const p of pigeons) add(p.state === "fly" ? p.groundY : p.y, (f) => drawPigeon(f, p, time));
      for (const person of s.people) {
        if (person.flag) add(person.y + 0.01, (f) => drawFlag(f, person, time));
        if (person.carry) add(person.y + 0.01, (f) => drawCarried(f, person, time));
        if (person.hold === "balloon") add(person.y + 0.01, (f) => drawBalloon(f, person.x + (person.dir > 0 ? 5 : 1), person.y - 4, person.balloon, time, 10));
      }
      if (event?.dog) {
        const d = event.dog;
        const h = d.follow;
        add(d.y, (f) => {
          drawDog(f, d, time);
          if (!h.gone) f.line(h.x + 4, h.y - 8, d.x + (d.dir > 0 ? 7 : 2), d.y - 6, C.rope);
        });
      }
      for (const v of event?.vehicles ?? []) if (!v.gone) add(v.y, (f) => drawVehicle(f, v, time));
    },
    overlay(f) {
      for (const b of balloons) drawBalloon(f, b.x, b.y + 9, b.color, s.time, 9);
    },
  };
}

// The flag of Brazil: a yellow rhombus and a blue globe on green.
const BRAZIL = ["GGGGGGGGG", "GGGGYGGGG", "GGYYBYYGG", "GYYBBBYYG", "GGYYBYYGG", "GGGGYGGGG", "GGGGGGGGG"];
const BRAZIL_COLORS = { G: rgb("#009c3b"), Y: rgb("#ffdf00"), B: rgb("#002776") };

function drawFlag(f, a, time) {
  const hx = Math.round(a.x) + (a.dir > 0 ? 5 : 1);
  const top = Math.round(a.y) - 30;
  f.rect(hx, top, 1, 21, C.metal);
  const wave = Math.floor(time * 4) % 2;
  BRAZIL.forEach((row, r) => [...row].forEach((ch, c) => f.px(hx + (a.dir > 0 ? 1 + c : -1 - c), top + r + (c > 4 ? wave : 0), BRAZIL_COLORS[ch])));
}

function drawVehicle(f, v, time) {
  const X = Math.round(v.x);
  const Y = Math.round(v.y);
  const flip = v.dir < 0;
  if (v.kind === "ducks") {
    const mother = { look: v.look, x: v.x, y: v.y, dir: -1, pose: "walk", phase: v.phase };
    drawActor(f, mother, time);
    for (let i = 0; i < v.count; i++) drawDuckling(f, v.x + 10 + i * 6, Y, -1, time, i);
    return;
  }
  if (v.kind === "trolleys") {
    for (let i = v.count - 1; i >= 0; i--) {
      const x = X + i * 3;
      const put = (dx, dy, c) => f.px(flip ? X + v.count * 3 + 6 - (x - X + dx) : x + dx, Y + dy, c);
      for (let c = 0; c < 7; c++) put(c, -8, C.metal);
      for (let r = -7; r < -3; r++) {
        put(0, r, C.metalDark);
        put(6, r, C.metal);
        if (r % 2) for (let c = 1; c < 6; c++) put(c, r, mix(C.metalDark, C.floorMid, 0.4));
      }
      for (let c = 0; c < 7; c++) put(c, -3, C.metalDark);
      put(1, -1, C.black);
      put(5, -1, C.black);
      put(1, -2, C.metalDark);
      put(5, -2, C.metalDark);
    }
    return;
  }
  const put = (dx, dy, c) => f.px(flip ? X + 17 - dx : X + dx, Y + dy, c);
  if (v.kind === "buggy") {
    const roof = C.white;
    for (let c = 1; c < 17; c++) put(c, -17, roof);
    for (let c = 2; c < 16; c++) put(c, -16, darken(roof, 0.15));
    for (let r = -15; r < -6; r++) {
      put(2, r, C.metalDark);
      put(16, r, C.metalDark);
    }
    if (Math.floor(time * 4) % 2) put(9, -18, glow(C.doorGlow));
    // Rider behind, driver in front, seen from the side.
    drawSeated(put, 4, -15, v.rider);
    drawSeated(put, 11, -15, v.driver);
    for (let r = -7; r < -2; r++) for (let c = 0; c < 18; c++) put(c, r, r === -7 ? lighten(roof, 0.1) : r === -5 ? C.passport : roof);
    put(17, -6, glow(C.lamp));
    for (const wx of [3, 13]) {
      put(wx, -2, C.black);
      put(wx + 1, -2, C.black);
      put(wx, -1, C.black);
      put(wx + 1, -1, C.black);
      put(wx, -2, C.metal);
    }
    return;
  }
  if (v.kind === "scrubber") {
    const body = C.screen;
    drawSeated(put, 2, -14, v.driver);
    for (let r = -8; r < -2; r++) for (let c = 0; c < 12; c++) put(c, r, r === -8 ? lighten(body, 0.3) : body);
    put(9, -10, C.ink);
    put(10, -11, C.ink);
    put(10, -12, C.ink);
    for (let r = -16; r < -8; r++) put(0, r, C.metalDark);
    if (Math.floor(time * 5) % 2) put(0, -17, glow(C.doorGlow));
    for (let c = 1; c < 11; c++) put(c, -2, Math.floor(time * 10 + c) % 3 === 0 ? C.metal : C.ink);
    put(2, -1, C.black);
    put(9, -1, C.black);
  }
}

/** A seated person from the side, for vehicles. `put` takes vehicle coordinates. */
function drawSeated(put, x, y, look) {
  const rows = look.head === "cap" || look.head === "beanie" ? ["..CCC..", ".CCCCCC", ".HHSSS.", ".HSSES.", "..SSS.."] : ["..HHH..", ".HHHHH.", ".HHSSS.", ".HSSES.", "..SSS.."];
  const map = { H: look.hair, S: look.skin, E: C.eye, C: look.hat };
  rows.forEach((row, r) => [...row].forEach((ch, c) => map[ch] && put(x + c, y + r, map[ch])));
  for (let r = 5; r < 9; r++) for (let c = 1; c < 6; c++) put(x + c, y + r, look.shirt);
}

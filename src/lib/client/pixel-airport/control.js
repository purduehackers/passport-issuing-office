// Passport control, two booths in front of the right end of the window: officers behind glass,
// a queue that winds between ropes in front, and the gate door in the wall to the right.

import { pick, glow } from "./frame.js";
import { C, SKIN, GREETINGS } from "./palette.js";
import { staffLook } from "./people.js";
import { actor, moveToward } from "./actors.js";
import { walkTo, K } from "./layout.js";
import { drawPostSign } from "./hall.js";
import { drawDesk, drawRope } from "./props.js";

const SPACING = 9;
const BOOTH_W = 18;

export function createControl(s) {
  let path = [];
  let length = 0;
  let queue = [];
  let desks = [];
  let guard = null;

  function build() {
    const { L } = s;
    const { x0, x1 } = L.control;
    const y = L.rows.back;
    // In from the left along the front lane, back along the middle one, then along the back lane to the booths.
    const lanes = [y + 30, y + 21, y + 12];
    path = [];
    for (let x = x0; x <= x1 - 6; x += 3) path.push([x, lanes[0]]);
    for (let x = x1 - 6; x >= x0 + 4; x -= 3) path.push([x, lanes[1]]);
    for (let x = x0 + 4; x <= x1 - 20; x += 3) path.push([x, lanes[2]]);
    length = 0;
    for (let i = 1; i < path.length; i++) length += Math.hypot(path[i][0] - path[i - 1][0], (path[i][1] - path[i - 1][1]) / K);
    desks = [0, 1].map((i) => {
      const x = x0 + 4 + i * (BOOTH_W + 12);
      return {
        x,
        base: y + 6,
        who: null,
        stamp: -1,
        officer: actor({ ...staffLook(s.random, "officer"), skin: SKIN[(s.seed + i * 2) % SKIN.length] }, x + 6, y - 1, { face: "front" }),
      };
    });
    guard = actor(staffLook(s.random, "guard"), L.control.door - 14, L.floorY + 6, { face: "front" });
  }

  /** The point at distance `d` from the head of the queue, walking back toward the entrance. */
  function pointAt(d) {
    let rest = Math.max(0, d);
    for (let i = path.length - 1; i > 0; i--) {
      const [ax, ay] = path[i];
      const [bx, by] = path[i - 1];
      const seg = Math.hypot(bx - ax, (by - ay) / K);
      if (rest <= seg) return [ax + ((bx - ax) * rest) / (seg || 1), ay + ((by - ay) * rest) / (seg || 1)];
      rest -= seg;
    }
    return path[0];
  }

  /** Steps from a booth to the gate door. */
  function toGate(desk) {
    const { L } = s;
    return [
      { to: [desk.x + BOOTH_W + 4, desk.base + 2] },
      { to: [L.control.door - 3, L.floorY + 3] },
      { do: (b) => s.enterGate(b) },
    ];
  }

  return {
    reset() {
      build();
      queue = [];
    },
    relayout() {
      build();
    },
    /** Steps for crew who skip the queue: past the second booth and through the gate. */
    staffWay() {
      return toGate(desks[1]);
    },
    /** A traveler heads for passport control. */
    join(a) {
      const [x, y] = path[0];
      a.script = [...walkTo(s.L, a, x - 8, y + 2, s.random), { do: (b) => queue.push(b) }];
    },
    update(dt) {
      queue.forEach((a, i) => {
        if (a.script.length) return;
        const ahead = queue[i - 1];
        const want = i === 0 ? length : Math.min(ahead.d - SPACING, length);
        if (a.d === undefined) a.d = 0;
        const gap = want - a.d;
        if (gap > (a.pose === "walk" ? 0.01 : 3)) {
          a.d = Math.min(want, a.d + a.speed * dt);
          const [x, y] = pointAt(length - a.d);
          moveToward(a, x - 3, y, 99);
          a.pose = "walk";
        } else a.pose = "stand";
      });
      const head = queue[0];
      const free = desks.find((d) => !d.who);
      if (head && free && head.d >= length - 0.5) {
        queue.shift();
        free.who = head;
        head.script = [
          { to: [free.x + 6, free.base + 3] },
          { turn: "back" },
          { do: (b) => b.look.kind === "person" && s.random() < 0.3 && s.fx.say(b, pick(s.random, ["HI!", "HELLO", "HEY"]), 0.9) },
          { wait: 1.1, pose: "present" },
          { do: () => (free.stamp = 0) },
          { wait: 1, pose: "present" },
          {
            do: (b) => {
              s.fx.say(free.officer, pick(s.random, GREETINGS), 1.1);
              free.who = null;
              b.pose = "stand";
              b.script = toGate(free);
            },
          },
        ];
      }
      for (const d of desks) {
        d.officer.pose = d.stamp >= 0 && d.stamp < 0.35 ? "armsup" : "stand";
        if (d.stamp < 0) continue;
        const before = d.stamp;
        d.stamp += dt;
        if (before < 0.2 && d.stamp >= 0.2) s.fx.burst(d.x + BOOTH_W / 2, d.base - 12, [C.glider, C.stampInk], 6, { speed: 26, up: 18 });
        if (d.stamp > 0.6) d.stamp = -1;
      }
      guard.face = "front";
    },
    draw(add) {
      const { L } = s;
      const { x0, x1 } = L.control;
      const y = L.rows.back;
      add(y - 3, (f) => drawPostSign(f, (x0 + x1) / 2 - 6, L.floorY - 40, ["PASSPORT", "GATE 270"], C.boardText, y - 4));
      for (const d of desks) {
        add.actor(d.officer, { ground: false });
        add(d.base, (f) => {
          drawDesk(f, d.x, d.base, BOOTH_W, C.booth);
          // A glass screen on the desk and a lamp that shows whether the booth is free.
          f.blendRect(d.x + 1, d.base - 19, BOOTH_W - 2, 8, C.glass, 0.18);
          f.rect(d.x + 1, d.base - 19, BOOTH_W - 2, 1, C.metal);
          f.rect(d.x + BOOTH_W - 2, d.base - 24, 1, 5, C.metalDark);
          f.px(d.x + BOOTH_W - 2, d.base - 25, glow(d.who ? C.navRed : C.navGreen));
        });
      }
      add.actor(guard, { ground: false });
      add(y + 8, (f) => drawRope(f, x1 - 18, x1, y + 8));
      add(y + 16, (f) => drawRope(f, x0 + 12, x1, y + 16));
      add(y + 25, (f) => drawRope(f, x0, x1 - 12, y + 25));
      add(y + 34, (f) => drawRope(f, x0 + 10, x1, y + 34));
    },
  };
}

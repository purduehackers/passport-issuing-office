// Check-in, two desks in front of the left end of the window: agents behind them, bags that ride a belt
// out to the apron, and a short queue between ropes in front.

import { pick, lighten } from "./frame.js";
import { C } from "./palette.js";
import { staffLook } from "./people.js";
import { actor, moveToward } from "./actors.js";
import { walkTo } from "./layout.js";
import { drawPostSign } from "./hall.js";
import { drawDesk, drawRope } from "./props.js";

const LINES = ["WINDOW?", "AISLE?", "GATE 270", "ENJOY!", "NEXT!", "ANY LIQUIDS?"];
const DESK_W = 20;

export function createCheckin(s) {
  let desks = [];
  let queue = [];
  let bags = [];

  function build() {
    const { L } = s;
    const { x0 } = L.checkin;
    const y = L.rows.back;
    desks = [0, 1].map((i) => {
      const x = x0 + 6 + i * (DESK_W + 10);
      return { x, base: y + 6, who: null, agent: actor(staffLook(s.random, "attendant", { dress: false, shirt: C.passport }), x + 7, y - 1, { face: "front" }) };
    });
  }

  /** Spot `i` in the queue: between the ropes, from the right end leftward. */
  const queueSpot = (i) => {
    const { L } = s;
    return [L.checkin.x1 - 6 - i * 8, L.rows.back + 15];
  };

  return {
    reset() {
      build();
      queue = [];
      bags = [];
    },
    relayout() {
      build();
    },
    /** A traveler with a bag heads for check-in. */
    join(a) {
      const [x, y] = queueSpot(Math.min(queue.length, 6));
      a.script = [...walkTo(s.L, a, x + 10, y + 4, s.random), { do: (b) => queue.push(b) }];
    },
    update(dt) {
      const { L } = s;
      const r = s.random;
      queue.forEach((a, i) => {
        if (a.script.length) return;
        const [x, y] = queueSpot(Math.min(i, 6));
        if (!moveToward(a, x, y, a.speed * dt)) return;
        a.pose = "stand";
        a.face = "side";
        a.dir = -1;
      });
      const head = queue[0];
      const free = desks.find((d) => !d.who);
      if (head && free && !head.script.length && Math.abs(head.x - queueSpot(0)[0]) < 1) {
        queue.shift();
        free.who = head;
        const color = head.look.bag;
        head.script = [
          { to: [free.x + 7, free.base + 3] },
          { turn: "back" },
          { wait: 0.8 },
          { do: (b) => ((b.look = { ...b.look, acc: null }), bags.push({ x: free.x + DESK_W + 2, color })) },
          { wait: 1.4 },
          { do: () => s.fx.say(free.agent, pick(r, LINES), 1.2) },
          { wait: 1 },
          { do: (b) => ((free.who = null), s.control.join(b)) },
        ];
      }
      // Bags ride a belt behind the desks to the left, then out to the apron.
      for (const bag of bags) {
        bag.x -= 12 * dt;
        if (bag.x < L.checkin.x0) {
          bag.gone = true;
          s.apronCrew.bag(bag.color);
        }
      }
      bags = bags.filter((b) => !b.gone);
      for (const d of desks) {
        d.agent.face = "front";
        d.agent.pose = d.who && Math.sin(s.time * 3 + d.x) > 0.6 ? "point" : "stand";
      }
    },
    draw(add) {
      const { L } = s;
      const { x0, x1 } = L.checkin;
      const y = L.rows.back;
      add(y - 3, (f) => {
        drawPostSign(f, (x0 + x1) / 2, L.floorY - 34, ["CHECK-IN"], C.glider, y - 4);
        // The belt behind the desks, with bags on it.
        f.rect(x0, y - 4, x1 - x0, 2, C.belt);
        for (let x = x0; x < x1; x += 3) f.px(x + (Math.floor(s.time * 8) % 3), y - 4, C.beltRidge);
        for (const bag of bags) {
          const bx = Math.round(bag.x);
          f.rect(bx - 2, y - 7, 4, 3, bag.color);
          f.rect(bx - 2, y - 7, 4, 1, lighten(bag.color, 0.3));
        }
      });
      for (const d of desks) add.actor(d.agent, { ground: false });
      for (const d of desks)
        add(d.base, (f) => {
          drawDesk(f, d.x, d.base, DESK_W);
          f.rect(d.x + 3, d.base - 15, 5, 4, C.monitor);
          f.px(d.x + 5, d.base - 14, C.screen);
          f.px(d.x + DESK_W / 2, d.base - 6, C.glider);
          f.px(d.x + DESK_W / 2 + 1, d.base - 5, C.glider);
          f.rect(d.x + DESK_W / 2 - 1, d.base - 4, 3, 1, C.glider);
        });
      add(y + 10, (f) => drawRope(f, x0 + 2, x1, y + 10));
      add(y + 20, (f) => drawRope(f, x0 + 2, x1 - 8, y + 20));
    },
  };
}

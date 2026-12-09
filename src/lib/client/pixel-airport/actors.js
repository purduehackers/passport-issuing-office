// Moving figures, their scripts, speech bubbles and particles.

import { textWidth, mix } from "./frame.js";
import { C } from "./palette.js";
import { stepOf, heightOf } from "./people.js";
import { K } from "./layout.js";

/** @typedef {{ [key: string]: any }} Actor A moving figure. Parts of the scene add their own fields. */

/** @returns {Actor} */
export function actor(look, x, y, extra = {}) {
  return { look, x, y, dir: 1, face: "side", pose: "stand", phase: 0, speed: 14, script: [], ...extra };
}

const moving = (a) => a.pose === "walk" || a.pose === "run";

/** Turns a figure toward a direction of travel on screen. People show their back when walking away and their face when coming closer. */
export function faceToward(a, dx, dy) {
  if (a.look.kind !== "person" || a.sideOnly || Math.abs(dx) >= Math.abs(dy / K) * 0.7) {
    if (Math.abs(dx) > 0.01) a.dir = dx > 0 ? 1 : -1;
    a.face = "side";
  } else a.face = dy < 0 ? "back" : "front";
}

/** Moves toward a point by at most `dist`, measured on the floor. Returns true on arrival. */
export function moveToward(a, tx, ty, dist) {
  const dx = tx - a.x;
  const dy = ty - a.y;
  const d = Math.hypot(dx, dy / K);
  if (d <= dist) {
    a.x = tx;
    a.y = ty;
    a.phase += d * stepOf(a);
    return true;
  }
  a.x += (dx / d) * dist;
  a.y += (dy / d) * dist;
  a.phase += dist * stepOf(a);
  faceToward(a, dx, dy);
  a.pose = a.run ? "run" : "walk";
  return false;
}

/**
 * Runs the steps of `a.script` in order. Steps:
 * `{ to: [x, y], speed }`, `{ wait: seconds, pose }`, `{ until: (a) => boolean, pose }`,
 * `{ turn: "side" | "front" | "back", dir }` and `{ do: (a) => void }`.
 * Returns true when the script is done.
 */
export function runScript(a, dt) {
  while (a.script.length) {
    const st = a.script[0];
    if (st.to) {
      if (!moveToward(a, st.to[0], st.to[1], (st.speed ?? a.speed) * dt)) return false;
    } else if (st.wait !== undefined) {
      st.t = (st.t ?? 0) + dt;
      a.pose = st.pose ?? (moving(a) ? "stand" : a.pose);
      if (st.t < st.wait) return false;
    } else if (st.until) {
      if (st.pose) a.pose = st.pose;
      else if (moving(a)) a.pose = "stand";
      if (!st.until(a)) return false;
    } else if (st.turn) {
      a.face = st.turn;
      if (st.dir) a.dir = st.dir;
    } else if (st.do) {
      st.do(a);
    }
    a.script.shift();
    dt = 0;
  }
  if (moving(a)) a.pose = "stand";
  return true;
}

// ---------------------------------------------------------------------------
// Bubbles and particles

export function createEffects(s) {
  let bubbles = [];
  let particles = [];

  return {
    reset() {
      bubbles = [];
      particles = [];
    },
    /** Shows a speech bubble over a figure, or at a point when `who` has `x` and `y` only. */
    say(who, text, seconds = 1.4) {
      bubbles = bubbles.filter((b) => b.who !== who);
      bubbles.push({ who, text, until: s.time + seconds });
    },
    burst(x, y, colors, count, { speed = 20, up = 15, gravity = 60, life = 0.6, kind = "dot" } = {}) {
      for (let i = 0; i < count; i++) {
        particles.push({
          x, y, kind,
          vx: (s.random() - 0.5) * speed,
          vy: -up * (0.4 + s.random() * 0.8),
          g: gravity,
          life: life * (0.6 + s.random() * 0.6),
          color: colors[Math.floor(s.random() * colors.length)],
        });
      }
    },
    float(x, y, kind, color, life = 1.2) {
      particles.push({ x, y, vx: 0, vy: -7, g: 0, life, max: life, kind, color });
    },
    update(dt) {
      for (const p of particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += p.g * dt;
        p.life -= dt;
      }
      particles = particles.filter((p) => p.life > 0);
      bubbles = bubbles.filter((b) => s.time < b.until && !b.who.gone);
    },
    draw(f) {
      for (const p of particles) {
        const x = Math.round(p.x);
        const y = Math.round(p.y);
        if (p.kind === "heart") {
          const c = p.color;
          f.px(x, y, c);
          f.px(x + 2, y, c);
          f.rect(x, y + 1, 3, 1, c);
          f.px(x + 1, y + 2, c);
        } else if (p.kind === "z") {
          f.text(x, y, "Z", mix(C.white, C.ceiling, 1 - p.life / p.max));
        } else if (p.kind === "note") {
          f.px(x + 1, y, p.color);
          f.px(x + 1, y + 1, p.color);
          f.px(x, y + 2, p.color);
          f.px(x + 1, y + 2, p.color);
        } else if (p.kind === "puff") {
          const t = 1 - p.life / p.max;
          f.blend(x, y, p.color, 0.7 * (1 - t));
          if (t > 0.3) f.blend(x + 1, y, p.color, 0.5 * (1 - t));
        } else if (p.kind === "flash") {
          f.px(x, y, C.white);
          f.px(x - 1, y, C.white);
          f.px(x + 1, y, C.white);
          f.px(x, y - 1, C.white);
          f.px(x, y + 1, C.white);
        } else f.px(x, y, p.color);
      }
      for (const b of bubbles) {
        const who = b.who;
        const w = textWidth(b.text) + 4;
        const headY = who.top !== undefined ? who.y - who.top : who.look ? who.y + (who.dy ?? 0) - heightOf(who.look) : who.y;
        const cx = Math.round(who.x + (who.mid ?? (who.look ? 3 : 0)));
        const bx = Math.max(1, Math.min(s.W - w - 1, cx - (w >> 1)));
        const by = Math.round(headY) - 11;
        f.rect(bx, by, w, 8, C.bubble);
        f.rect(bx + 1, by + 8, w - 2, 1, mix(C.bubble, C.black, 0.25));
        const tail = Math.max(bx + 1, Math.min(bx + w - 3, cx));
        f.rect(tail, by + 8, 2, 1, C.bubble);
        f.px(tail, by + 9, C.bubble);
        f.text(bx + 2, by + 2, b.text, C.bubbleText);
      }
    },
  };
}

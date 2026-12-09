/**
 * Pixel airport: an animated pixel-art terminal on a <canvas>, seen from above and busy like a picture book.
 * Travelers check in, walk around the fountain, get their passports stamped and board through the jet bridge,
 * arrivals wait for their bags, and many small stories go on around them while planes come and go outside.
 * No dependencies. Works in any framework or in a plain HTML page.
 */

import { Frame, rng, clamp, glow, EMIT, OBJ } from "./frame.js";
import { C } from "./palette.js";
import { drawActor } from "./people.js";
import { createEffects, runScript } from "./actors.js";
import { layout } from "./layout.js";
import { buildSky, paintSky, drawSkyLife, buildApron, createTraffic, createApron } from "./outside.js";
import { buildLight, createLighting } from "./lighting.js";
import { buildHall, createBoard, drawDoor, drawWayfinding } from "./hall.js";
import { createCheckin } from "./checkin.js";
import { createControl } from "./control.js";
import { createFountain } from "./fountain.js";
import { createCafe } from "./cafe.js";
import { createLounge } from "./lounge.js";
import { createCrowd } from "./crowd.js";
import { createShops } from "./shops.js";

/**
 * @typedef {object} PixelAirportOptions
 * @property {number} [cell]               Size of one pixel, in CSS pixels. The default fits the canvas.
 * @property {number} [seed=7]             Seed for the skyline, stars and travelers.
 * @property {boolean} [interactive=true]  The sky shifts with the pointer.
 * @property {boolean} [day=false]         Starts by day instead of at night.
 */

/**
 * @typedef {object} PixelAirport
 * @property {(day: boolean) => void} setDay  Lets the sun rise (true) or set (false) in about a second and a half.
 * @property {() => void} stop                Stops the animation and removes the listeners.
 */

/** Seconds for the sun to rise or set. */
const SUNRISE = 1.4;

const MIN_W = 320;
const MIN_H = 200;

/**
 * Starts the airport on a canvas. The canvas fills its own CSS box.
 * Give it `image-rendering: pixelated` so the pixels stay sharp.
 * @param {HTMLCanvasElement} canvas
 * @param {PixelAirportOptions} [options]
 * @returns {PixelAirport}
 */
export function pixelAirport(canvas, options = {}) {
  const { seed = 7, interactive = true } = options;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const context = canvas.getContext("2d");
  const pointer = { target: 0, x: 0 };
  const view = { x: 0, y: 0 };
  let frame = 0;
  let last = 0;
  let f = null;
  let layers = null;
  let later = [];
  let walkers = { arr: [], dep: [] };
  const doors = { arr: 0, dep: 0 };
  const lighting = createLighting();
  let dayTarget = options.day ? 1 : 0;

  /** Shared scene state that every part reads. */
  const s = {
    W: 0,
    H: 0,
    L: null,
    time: 0,
    seed,
    /** Time of day: 0 at night, 1 by day. */
    day: dayTarget,
    random: rng(seed),
    people: [],
    /** Runs `fn` after `seconds`. */
    later(seconds, fn) {
      later.push({ at: s.time + seconds, fn });
    },
    /** A figure walks through the departure gate and soon shows up in the jet bridge. */
    enterGate(a) {
      a.gone = true;
      walkers.dep.push({ t: 0, speed: 0.12 + s.random() * 0.05 });
    },
    bridges: {
      /** Someone walks down the arrivals bridge, and `fn` runs when they reach the door. */
      arrive(delay, fn) {
        walkers.arr.push({ t: -delay * 0.15, speed: 0.15, fn });
      },
    },
  };
  s.fx = createEffects(s);
  s.traffic = createTraffic(s);
  s.apronCrew = createApron(s);
  const board = createBoard(s);
  s.checkin = createCheckin(s);
  s.control = createControl(s);
  s.fountain = createFountain(s);
  s.cafe = createCafe(s);
  s.lounge = createLounge(s);
  s.shops = createShops(s);
  s.crowd = createCrowd(s);
  const parts = [s.checkin, s.control, s.fountain, s.cafe, s.lounge, s.shops, s.crowd];

  // -------------------------------------------------------------------------
  // Update

  function update(dt) {
    s.time += dt;
    if (s.day !== dayTarget) s.day = dayTarget > s.day ? Math.min(dayTarget, s.day + dt / SUNRISE) : Math.max(dayTarget, s.day - dt / SUNRISE);
    pointer.x += (pointer.target - pointer.x) * Math.min(1, dt * 4);
    s.traffic.update(dt);
    s.apronCrew.update(dt);
    board.update(dt);
    for (const a of s.people) if (a.script.length) runScript(a, dt);
    for (const part of parts) part.update(dt);
    s.people = s.people.filter((a) => !a.gone);
    s.fx.update(dt);
    const due = later.filter((l) => s.time >= l.at);
    later = later.filter((l) => s.time < l.at);
    for (const l of due) l.fn();

    for (const w of walkers.dep) w.t += w.speed * dt;
    walkers.dep = walkers.dep.filter((w) => w.t < 1);
    for (const w of walkers.arr) {
      w.t += w.speed * dt;
      if (w.t >= 1 && w.fn) {
        w.fn();
        w.fn = null;
      }
    }
    walkers.arr = walkers.arr.filter((w) => w.t < 1);
    const near = (x) => s.people.some((a) => Math.abs(a.x + 3 - x) < 10 && a.y < s.L.base(x) + 14);
    const step = (v, open) => clamp(v + (open ? dt * 3 : -dt * 1.5), 0, 1);
    doors.arr = step(doors.arr, near(s.L.arrivals) || walkers.arr.some((w) => w.t > 0.8));
    doors.dep = step(doors.dep, near(s.L.control.door));
  }

  // -------------------------------------------------------------------------
  // Draw

  /** Things near the glass fade a little into the dark. */
  function haze(y) {
    return clamp((s.L.faceTop + 30 - y) / 30, 0, 1) * 0.1;
  }

  function draw() {
    const { L, W, time } = s;
    const skyShift = Math.round(-L.pad + pointer.x * 4);

    // Outside. Stars, lit windows and runway lights fade as the sun comes up.
    const night = clamp(1 - s.day * 1.8, 0, 1);
    f.draw(paintSky(layers.sky, L, s.day), skyShift, 0);
    drawSkyLife(f, layers.sky, L, s.day, time, skyShift);
    if (night > 0) {
      for (const star of layers.sky.stars) {
        const v = Math.sin(time * star.speed + star.phase);
        if (v > -0.3) f.blend(star.x + skyShift, star.y, v > 0.6 ? C.star : C.starDim, night);
      }
      const rw = W + L.pad * 2;
      for (let x = 0; x < rw; x += 6) {
        f.px(x + skyShift, L.runway - 1, glow((Math.floor(time * 12) - x / 6) % 18 === 0 ? C.white : C.edgeLight));
        f.px(x + skyShift, L.runway + 3, glow(C.edgeLight));
      }
    }
    for (const tw of layers.sky.twinkles) {
      if (!tw.beacon && night < 0.5) continue;
      const on = tw.beacon ? Math.floor(time * tw.speed + tw.phase) % 2 === 0 : Math.sin(time * tw.speed + tw.phase) > 0.3;
      if (on) f.px(tw.x + skyShift, tw.y, glow(tw.color ?? (tw.beacon ? C.navRed : C.windowLit)));
    }
    s.traffic.drawFar(f, skyShift);
    f.draw(layers.apron.frame, 0, 0);
    if (night > 0) for (const l of layers.apron.lights) if (Math.sin(time * 1.5 + l.phase) > -0.5) f.px(l.x, l.y, glow(C.taxiLight));
    s.apronCrew.draw(f);
    // Boarding travelers walk down the jet bridge to the plane.
    const bridge = layers.apron.bridge;
    for (const w of walkers.dep) {
      const p = bridge[Math.min(bridge.length - 1, Math.floor(w.t * bridge.length))];
      if (!p) continue;
      f.rect(p[0], p[1] + 1, 1, 3, C.black);
      f.px(p[0], p[1], C.black);
    }

    // The hall.
    f.draw(layers.hall, 0, 0);
    // Arrivals come out of the gate door that boarding travelers go through.
    drawDoor(f, L, L.control.door, Math.max(doors.arr, doors.dep));
    board.draw(f);
    const box = board.box();
    if (box) drawWayfinding(f, L.board.x, box.y + box.h + 5);

    const items = [];
    const ground = [];
    const add = (y, paint) => items.push({ y, paint, n: items.length });
    add.actor = (a, opts = {}) => {
      if (a.gone || a.hidden) return;
      add(a.y, (fr) => {
        if (a.clipY === undefined) return drawActor(fr, a, time);
        fr.clip = { x0: 0, y0: 0, x1: fr.w, y1: Math.round(a.clipY) };
        drawActor(fr, a, time);
        fr.clip = null;
      });
      if (opts.ground !== false && a.clipY === undefined) ground.push(a);
    };
    for (const part of parts) part.draw(add);
    for (const a of s.people) add.actor(a);

    for (const part of parts) part.floor?.(f);
    for (const a of ground) {
      const x = Math.round(a.x);
      const y = Math.round(a.y);
      f.blendRect(x - 1, y - 1, 9, 2, C.black, 0.25);
      f.blendRect(x, y + 1, 7, 1, C.black, 0.15);
    }

    items.sort((a, b) => a.y - b.y || a.n - b.n);
    f.fogColor = C.wall;
    for (const item of items) {
      f.fog = haze(item.y);
      item.paint(f);
    }
    f.fog = 0;
    for (const part of parts) part.overlay?.(f);
    f.mat = EMIT;
    s.fx.draw(f);
    f.mat = OBJ;
    lighting.apply(f, s.day);
    context.putImageData(f.image, -view.x, -view.y);
  }

  // -------------------------------------------------------------------------
  // Lifecycle

  function resize() {
    const box = canvas.getBoundingClientRect();
    const cell = options.cell ?? Math.max(3, Math.round(Math.min(box.width / 440, box.height / 275)));
    const vw = Math.max(32, Math.ceil(box.width / cell));
    const vh = Math.max(32, Math.ceil(box.height / cell));
    const W = Math.max(vw, MIN_W);
    const H = Math.max(vh, MIN_H);
    // A narrow screen shows the middle of the hall, a short one its top.
    view.x = Math.round((W - vw) / 2);
    view.y = 0;
    if (canvas.width !== vw || canvas.height !== vh) {
      canvas.width = vw;
      canvas.height = vh;
    }
    if (W === s.W && H === s.H) return draw();
    s.W = W;
    s.H = H;
    f = new Frame(W, H);
    s.L = layout(W, H);
    s.apron = buildApron(s.L);
    layers = { sky: buildSky(s.L, seed), apron: s.apron, hall: buildHall(s.L) };
    s.random = rng(seed);
    s.time = 0;
    s.people = [];
    later = [];
    walkers = { arr: [], dep: [] };
    s.fx.reset();
    s.traffic.reset();
    s.apronCrew.reset();
    board.reset();
    for (const part of parts) part.reset();
    lighting.set(buildLight(s.L, parts.flatMap((part) => part.lights?.() ?? [])));
    // Warm up so the scene starts busy. With reduced motion, this is the only frame.
    for (let i = 0; i < 900; i++) update(0.05);
    draw();
  }

  const loop = (now) => {
    const dt = Math.min(0.1, (now - (last || now)) / 1000);
    last = now;
    update(dt);
    draw();
    frame = requestAnimationFrame(loop);
  };
  const toggle = () => {
    cancelAnimationFrame(frame);
    last = 0;
    if (!document.hidden && !still) frame = requestAnimationFrame(loop);
  };
  const move = (event) => (pointer.target = (event.clientX / innerWidth) * 2 - 1);
  const leave = () => (pointer.target = 0);

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  document.addEventListener("visibilitychange", toggle);
  // Touch scrolling also sends pointer events, so only a real mouse moves the view.
  if (interactive && !still && matchMedia("(pointer: fine)").matches) {
    addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
  }
  toggle();

  return {
    setDay(day) {
      dayTarget = day ? 1 : 0;
      // Without animation, the change shows at once.
      if (still || document.hidden) {
        s.day = dayTarget;
        draw();
      }
    },
    stop() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener("visibilitychange", toggle);
      removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", leave);
    },
  };
}

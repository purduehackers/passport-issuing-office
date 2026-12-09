// The shape of the hall and where everything is, seen straight from the front like a stage:
// one huge window fills the view down to a strip of floor, where people walk in a few rows. A step of `d` on the
// floor toward or away from the viewer shows as `d * K` pixels on screen.


export const K = 0.45;

export function layout(W, H) {
  const cx = W / 2;
  const top = 2;
  const floorY = Math.round(H * 0.78);
  const band = H - floorY;
  const row = (t) => Math.round(floorY + band * t);
  const lw = 0;
  const rw = 0;
  const glass = [0, W];
  const horizon = floorY - Math.round((floorY - top) * 0.3);
  const rows = { back: row(0.1), laneA: row(0.3), mid: row(0.54), laneB: row(0.76), front: H - 3 };
  const door = W - 16;
  const cafe = { x0: 3, x1: 43 };
  const vend = cafe.x1 + 6;

  const L = {
    W, H, cx, top, ceil: top, floorY, faceTop: floorY, floorH: band, rows, glass, lw, rw, horizon,
    runway: horizon + 5,
    pad: 8,
    base: () => floorY,
    baseF: () => floorY,
    height: () => floorY - top,
    sign: () => floorY - 40,
    along: Float32Array.from({ length: W + 1 }, (_, x) => x),
    wallAt: (x, inset = 0) => [x, floorY + inset * K],
    // A café kiosk and vending machines by the window, then check-in, the fountain in the middle and passport control.
    vend,
    checkin: { x0: vend + 27, x1: vend + 27 + 62 },
    fountain: { x: Math.round(cx), y: rows.mid + 4, rx: 30, ry: 3 },
    control: { x0: door - 84, x1: door - 24, door },
    arrivals: door,
    cafe,
    shop: { x0: door + 10, x1: W - 3 },
    lounge: { x: Math.round(cx + (W - cx) * 0.33), y: H - 4 },
    kids: { x: Math.round(W * 0.1), y: H - 4 },
    trains: { x: Math.round(cx) - 15, y: H - 12 },
    board: { x: Math.round(cx), y: top + 30 },
  };
  L.ring = { x: L.fountain.x, y: rows.mid, rx: 44, ry: rows.laneB - rows.mid };
  L.nodes = navNodes(L);
  return L;
}

/** Walkway points in the two lanes and the walks between them that pass the furniture. */
function navNodes(L) {
  const { W, H, cx, rows, checkin, control, glass } = L;
  const n = {
    r0: [cx + 42, rows.mid], r1: [cx + 28, rows.laneB], r2: [cx, rows.laneB + 3], r3: [cx - 28, rows.laneB],
    r4: [cx - 42, rows.mid], r5: [cx - 28, rows.laneA], r6: [cx, rows.laneA - 2], r7: [cx + 28, rows.laneA],
    ck: [checkin.x1 + 6, rows.laneA + 6],
    pp: [control.x0 - 8, rows.laneA + 8],
    arr: [L.arrivals - 6, L.floorY + 10],
    cafe: [L.cafe.x1 + 4, rows.laneA],
    shop: [control.x1 + 6, L.floorY + 12],
    aL: [glass[0] + 10, rows.laneA],
    aR: [glass[1] - 10, rows.laneA + 2],
    bL: [24, rows.laneB],
    bR: [W - 24, rows.laneB],
    kids: [L.kids.x + 26, L.kids.y - 14],
    lounge: [L.lounge.x - 30, L.lounge.y - 18],
    trains: [L.trains.x + 15, L.trains.y - 8],
    botL: [Math.round(W * 0.3), H + 14],
    botR: [Math.round(W * 0.7), H + 14],
    left: [-14, rows.laneB],
    right: [W + 14, rows.laneB],
  };
  const edges = [
    ["r0", "r1"], ["r1", "r2"], ["r2", "r3"], ["r3", "r4"], ["r4", "r5"], ["r5", "r6"], ["r6", "r7"], ["r7", "r0"],
    ["r5", "ck"], ["ck", "aL"], ["aL", "cafe"], ["cafe", "bL"], ["bL", "left"], ["bL", "kids"], ["kids", "botL"], ["bL", "r3"],
    ["r7", "pp"], ["pp", "aR"], ["aR", "arr"], ["arr", "shop"], ["shop", "bR"], ["bR", "right"], ["bR", "lounge"], ["lounge", "r1"],
    ["lounge", "botR"], ["r1", "bR"], ["trains", "r2"], ["trains", "botL"], ["trains", "botR"], ["r3", "botL"], ["r1", "botR"],
    ["ck", "r4"], ["pp", "r0"],
  ];
  const adj = {};
  for (const k of Object.keys(n)) adj[k] = [];
  for (const [a, b] of edges) {
    adj[a].push(b);
    adj[b].push(a);
  }
  return { pos: n, adj };
}

const dist = (a, b) => Math.hypot(a[0] - b[0], (a[1] - b[1]) / K);

/** The walkway points from one named point to another, shortest first. */
export function route(L, from, to) {
  const { pos, adj } = L.nodes;
  const best = { [from]: 0 };
  const prev = {};
  const open = new Set([from]);
  while (open.size) {
    let cur = null;
    for (const k of open) if (cur === null || best[k] < best[cur]) cur = k;
    open.delete(cur);
    if (cur === to) break;
    for (const next of adj[cur]) {
      const d = best[cur] + dist(pos[cur], pos[next]);
      if (best[next] === undefined || d < best[next]) {
        best[next] = d;
        prev[next] = cur;
        open.add(next);
      }
    }
  }
  const path = [to];
  while (path[0] !== from && prev[path[0]]) path.unshift(prev[path[0]]);
  return path.map((k) => pos[k]);
}

/** The walkway point nearest to (x, y). */
export function nearest(L, x, y) {
  let bestK = null;
  let bestD = Infinity;
  for (const [k, p] of Object.entries(L.nodes.pos)) {
    const d = dist(p, [x, y]);
    if (d < bestD) {
      bestD = d;
      bestK = k;
    }
  }
  return bestK;
}

/** Script steps that walk a figure from where it is to a named walkway point, with a little wander. */
export function walk(L, a, to, random, jitter = 3) {
  return route(L, nearest(L, a.x, a.y), to).map(([x, y]) => ({ to: [x + (random() - 0.5) * jitter * 2, y + (random() - 0.5) * jitter] }));
}

/** Script steps that walk a figure to a point, along the walkway. */
export function walkTo(L, a, x, y, random) {
  return [...walk(L, a, nearest(L, x, y), random), { to: [x, y] }];
}

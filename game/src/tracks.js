// Track definitions and spline geometry for Apex Drift GP Turbo.
// Each circuit is a closed Catmull-Rom loop sampled into frames with
// position, tangent, normal, curvature and cumulative distance.

export const TRACK_DEFS = [
  {
    id: 'harbor', name: 'Harbor Loop', place: 'Coastal bay circuit',
    halfW: 76, theme: 'coast', weather: { kind: 'dry', grip: 1.0 },
    points: [[420, 1020], [720, 520], [1320, 360], [2020, 460], [2320, 920], [2060, 1320], [1520, 1260], [1260, 1560], [980, 1420], [720, 1620], [430, 1360]],
    pads: [{ s: 0.14, lat: -22 }, { s: 0.38, lat: 26 }, { s: 0.57, lat: 0 }, { s: 0.79, lat: -30 }, { s: 0.94, lat: 16 }],
    medals: { gold: 17.5, silver: 19.5, bronze: 22.0 },
  },
  {
    id: 'canyon', name: 'Canyon Run', place: 'Red-rock switchbacks',
    halfW: 60, theme: 'canyon', weather: { kind: 'dry', grip: 0.98 },
    points: [[320, 620], [920, 420], [1520, 660], [1120, 960], [1720, 1160], [2320, 920], [2420, 1520], [1720, 1780], [920, 1680], [360, 1220]],
    pads: [{ s: 0.10, lat: 18 }, { s: 0.33, lat: -16 }, { s: 0.52, lat: 20 }, { s: 0.74, lat: -20 }, { s: 0.90, lat: 10 }],
    medals: { gold: 21.5, silver: 24.5, bronze: 27.5 },
  },
  {
    id: 'neon', name: 'Neon Night GP', place: 'Floodlit city streets',
    halfW: 66, theme: 'city', weather: { kind: 'dry', grip: 1.0 },
    points: [[360, 420], [1220, 360], [2120, 420], [2280, 920], [1720, 1060], [1880, 1520], [1120, 1680], [620, 1420], [760, 960], [320, 820]],
    pads: [{ s: 0.16, lat: 0 }, { s: 0.36, lat: -24 }, { s: 0.55, lat: 24 }, { s: 0.72, lat: -12 }, { s: 0.92, lat: 20 }],
    medals: { gold: 20.0, silver: 22.0, bronze: 25.0 },
  },
  {
    id: 'monsoon', name: 'Monsoon Bay', place: 'Rain-soaked harbour road',
    halfW: 70, theme: 'rain', weather: { kind: 'rain', grip: 0.74 },
    points: [[420, 820], [920, 360], [1720, 320], [2280, 720], [2020, 1220], [1420, 1120], [1220, 1620], [620, 1680], [360, 1270]],
    pads: [{ s: 0.12, lat: -18 }, { s: 0.30, lat: 22 }, { s: 0.50, lat: -8 }, { s: 0.68, lat: 26 }, { s: 0.86, lat: -24 }],
    medals: { gold: 18.0, silver: 20.5, bronze: 23.0 },
  },
  {
    id: 'aurora', name: 'Aurora Ice Ring', place: 'Snowfield under the aurora',
    halfW: 84, theme: 'snow', weather: { kind: 'snow', grip: 0.56 },
    points: [[520, 1020], [820, 420], [1620, 320], [2320, 620], [2380, 1220], [1820, 1680], [1020, 1740], [470, 1470]],
    pads: [{ s: 0.08, lat: 0 }, { s: 0.22, lat: -30 }, { s: 0.36, lat: 28 }, { s: 0.50, lat: 0 }, { s: 0.64, lat: -28 }, { s: 0.78, lat: 30 }, { s: 0.92, lat: -14 }],
    medals: { gold: 18.5, silver: 20.5, bronze: 23.5 },
  },
];

const SAMPLES = 720;

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack(def) {
  const pts = def.points;
  const n = pts.length;
  const raw = [];
  const per = Math.floor(SAMPLES / n);
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    for (let j = 0; j < per; j++) raw.push(catmull(p0, p1, p2, p3, j / per));
  }
  const m = raw.length;
  const frames = [];
  let length = 0;
  for (let i = 0; i < m; i++) {
    const a = raw[i], b = raw[(i + 1) % m];
    const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
    frames.push({ x: a[0], y: a[1], s: length, seg });
    length += seg;
  }
  for (let i = 0; i < m; i++) {
    const prev = frames[(i - 1 + m) % m], cur = frames[i], next = frames[(i + 1) % m];
    let tx = next.x - prev.x, ty = next.y - prev.y;
    const tl = Math.hypot(tx, ty) || 1;
    tx /= tl; ty /= tl;
    cur.tx = tx; cur.ty = ty;
    cur.nx = -ty; cur.ny = tx;
    cur.ang = Math.atan2(ty, tx);
  }
  for (let i = 0; i < m; i++) {
    const a = frames[(i - 3 + m) % m], b = frames[(i + 3) % m];
    let d = b.ang - a.ang;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    const dist = frames[(i + 3) % m].s - frames[(i - 3 + m) % m].s;
    frames[i].curv = d / Math.max(1, Math.abs(dist) || 1) * Math.sign(dist || 1);
  }
  const pads = def.pads.map((p) => {
    const pos = pointAtRaw(frames, length, p.s * length, p.lat);
    return { s: p.s * length, sFrac: p.s, lat: p.lat, x: pos.x, y: pos.y };
  });
  return {
    def, id: def.id, name: def.name, halfW: def.halfW, theme: def.theme,
    weather: def.weather, medals: def.medals, frames, length, pads,
    pit: { s0: 0.968, s1: 0.028, lat0: def.halfW + 6, lat1: def.halfW + 40 },
  };
}

function frameIndexAt(frames, length, s) {
  let wrapped = ((s % length) + length) % length;
  let lo = 0, hi = frames.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (frames[mid].s <= wrapped) lo = mid; else hi = mid - 1;
  }
  return lo;
}

function pointAtRaw(frames, length, s, lat) {
  const i = frameIndexAt(frames, length, s);
  const f = frames[i];
  const next = frames[(i + 1) % frames.length];
  const segLen = (next.s > f.s ? next.s - f.s : next.s + length - f.s) || 1;
  const wrapped = ((s % length) + length) % length;
  const t = Math.min(1, Math.max(0, (wrapped - f.s) / segLen));
  const x = f.x + (next.x - f.x) * t + f.nx * lat;
  const y = f.y + (next.y - f.y) * t + f.ny * lat;
  return { x, y, ang: f.ang, idx: i, curv: f.curv };
}

export function pointAt(track, s, lat) {
  return pointAtRaw(track.frames, track.length, s, lat);
}

export function nearestFrame(track, x, y, hint) {
  const frames = track.frames, m = frames.length;
  let best = hint, bestD = Infinity;
  for (let k = -70; k <= 70; k++) {
    const i = ((hint + k) % m + m) % m;
    const f = frames[i];
    const d = (f.x - x) * (f.x - x) + (f.y - y) * (f.y - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  const f = frames[best];
  const lat = (x - f.x) * f.nx + (y - f.y) * f.ny;
  const along = (x - f.x) * f.tx + (y - f.y) * f.ty;
  return { idx: best, s: f.s + along, lat, dist: Math.sqrt(bestD), frame: f };
}

export function curvatureAhead(track, s, dist) {
  let worst = 0, worstSigned = 0;
  for (let d = 0; d <= dist; d += 36) {
    const p = pointAt(track, s + d, 0);
    if (Math.abs(p.curv) > Math.abs(worst)) { worst = p.curv; worstSigned = p.curv; }
  }
  return worstSigned;
}

export function barrierLimit(track, sFrac, lat) {
  const inPitSpan = sFrac >= track.pit.s0 || sFrac <= track.pit.s1;
  if (inPitSpan && lat > 0) return track.halfW + 46;
  return track.halfW + 30;
}

export function inPitZone(track, sFrac, lat) {
  const inSpan = sFrac >= track.pit.s0 || sFrac <= track.pit.s1;
  return inSpan && lat >= track.pit.lat0 && lat <= track.pit.lat1;
}

export function medalFor(track, lapTime) {
  if (!isFinite(lapTime)) return null;
  if (lapTime <= track.medals.gold) return 'gold';
  if (lapTime <= track.medals.silver) return 'silver';
  if (lapTime <= track.medals.bronze) return 'bronze';
  return null;
}

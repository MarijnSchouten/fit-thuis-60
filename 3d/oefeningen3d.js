// Zelfgemaakte 3D-bewegingen voor oefeningen die Mixamo niet heeft.
// Hoeken in graden (zie pose3d.js). Vuistregels:
//  - bot dat omlaag wijst (been, arm): x negatief = naar voren; x positief = naar achter
//  - bot dat omhoog wijst (romp, nek): x positief = naar voren buigen
//  - knie/elleboog buigen: kuit x positief, onderarm (hangend) x negatief
//  - z bij links: positief = naar buiten (zijwaarts heffen); rechts wordt gespiegeld
//  - root x -90 = op de rug liggen, +90 = op de buik
import { pose } from './pose3d.js';

const P = pose;
const sym = (o, s) => Object.assign({}, o, { sym: Object.assign({}, o.sym || {}, s) });
// herhaling: a -> b -> a
const rep = (a, b, hold = 0.12) => [[0, a], [hold, a], [0.45, b], [0.45 + hold, b], [0.95, a], [1, a]];
// afwisselend: a -> b -> a -> c -> a
const alt = (a, b, c) => [[0, a], [0.08, a], [0.25, b], [0.33, b], [0.5, a], [0.58, a], [0.75, c], [0.83, c], [1, a]];
// rondgang door een lijst houdingen
const loop = (...ps) => ps.map((p, i) => [i / ps.length, p]).concat([[1, ps[0]]]);

// --- veelgebruikte delen
const ARMS_FWD = { Arm: [-90, 0, 0], Fore: [0, 0, 0] };           // armen gestrekt naar voren
const COUNTER = { Arm: [-52, 0, 6], Fore: [-16, 0, 0], Hand: [20, 0, 0] };          // handen op aanrecht
const HIPS = { Arm: [10, 0, 30], Fore: [-60, 0, -110], Hand: [0, 0, 0] }; // handen in de zij
const CHEST = { Arm: [-25, 0, 15], Fore: [-110, 0, -40] };           // handen voor de borst
const HEAD = { Arm: [0, 0, 100], Fore: [0, 0, 150] };              // handen achter het hoofd
const BACK = { root: [-90, 0, 0] };                                  // op de rug
const KNEES_UP = { Thigh: [-55, 0, 4], Calf: [105, 0, 0], Foot: [-45, 0, 0] };
const FOURS = o => Object.assign({ root: [82, 0, 0], neck: [-25, 0, 0], head: [-10, 0, 0] }, o, {
  sym: Object.assign({ Thigh: [-90, 0, 3], Calf: [90, 0, 0], Foot: [40, 0, 0], Arm: [-86, 0, 4], Fore: [0, 0, 0], Hand: [-75, 0, 0] }, (o || {}).sym || {}) });

// voeten vast op de vloer (w = halve spreiding in m), bekken verschuift/kantelt; de knieën lossen het op (pose3d legIK)
const stance = ({ dx = 0, dz = 0, rx = 0, rz = 0, w = 0.03, low = 0.03 } = {}) =>
  ({ root: [rx, 0, rz], pos: [dx, -low, dz], feet: { l: [w, 0], r: [-w, 0] } });
// voeten op één lijn (midden), hiel tegen tenen: lijn(voorvoet-positie links, rechts) in m vooruit
const HW = 0.096, FL = 0.125;
const line = (lz, rz, ly = 0, ry = 0) => ({ feet: { l: [-HW, lz, ly], r: [HW, rz, ry] } });
// over een lijn lopen: voeten om en om, hiel tegen tenen; 3 passen vooruit (met heen-en-weer afspelen ook terug)
const lineWalk = A => {
  const off = -0.375, keys = []; let l = 0.125, r = -0.125;
  const at = (lz, rz, ly = 0, ry = 0, lean = 0) => mk(s(A), line(lz + off, rz + off, ly, ry),
    { pos: [0, -0.02, Math.max(lz, rz) - 0.1 + off], root: [0, 0, lean] });
  keys.push([0, at(l, r)]);
  for (let k = 0; k < 3; k++) {
    const t0 = 0.04 + k / 3 * 0.92, right = k % 2 === 0, from = right ? r : l, to = from + 0.5;
    keys.push([t0 + 0.04, at(l, r, 0, 0, right ? 2 : -2)]);
    if (right) { keys.push([t0 + 0.17, at(l, (from + to) / 2, 0, 0.09, 2)]); r = to; }
    else { keys.push([t0 + 0.17, at((from + to) / 2, r, 0.09, 0, -2)]); l = to; }
    keys.push([t0 + 0.3, at(l, r)]);
  }
  keys.push([1, at(l, r)]);
  return keys;
};
// gesloten kromme (Catmull-Rom) door punten, n stappen: voor ronde, vloeiende cirkelbewegingen
const ring = (pts, n) => [...Array(n).keys()].map(i => {
  const u = i / n * pts.length, k = Math.floor(u), t = u - k, P = j => pts[(j + pts.length) % pts.length];
  const [p0, p1, p2, p3] = [P(k - 1), P(k), P(k + 1), P(k + 2)];
  return p1.map((_, d) => 0.5 * (2 * p1[d] + (-p0[d] + p2[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t * t + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * t * t * t));
});
const s = (...parts) => { const o = { sym: {} }; for (const p of parts) for (const k in p) o.sym[k] = p[k]; return o; };
const L = (o, side) => { const r = {}; for (const k in o) r[(side || 'l') + k] = o[k]; return r; };
const mir = v => [v[0], -v[1], -v[2]];
const R = o => { const r = {}; for (const k in o) r['r' + k] = mir(o[k]); return r; };
const mk = (...objs) => P(Object.assign({}, ...objs));
const sp = (x, y = 0, z = 0) => ({ spine: [x, y, z], spine1: [x, y, z], spine2: [x, y, z] });

// spiegel een pose-specificatie links <-> rechts (voor zijwaartse oefeningen)
const flip = o => {
  const r = {};
  for (const k in o) {
    const v = o[k];
    if (k === 'pos') r.pos = [-v[0], v[1], v[2]];
    else if (k === 'feet' || k === 'hands') {
      const f = x => x && [-x[0], ...x.slice(1)], q = {}; if (v.l) q.r = f(v.l); if (v.r) q.l = f(v.r); if (v.pole) q.pole = v.pole; r[k] = q;
      if (k === 'feet') { for (const sd of ['l', 'r']) if (q[sd] && q[sd][4]) q[sd][4] = -q[sd][4]; }
    } else if (k === 'sym' || k === 'palmDown' || k === 'g') r[k] = v;
    else if (/^[lr][A-Z]/.test(k)) r[(k[0] === 'l' ? 'r' : 'l') + k.slice(1)] = mir(v);
    else r[k] = mir(v);
  }
  return r;
};

// ---- lopen met voeten op vaste plekken (ook trap op en af, omdraaien)
// voet = { x, z, y, yaw } in m/graden in modelruimte (x = links, z = voor, y = hoogte boven de vloer); 0-stand: voeten op x = ±F0X
const F0X = 0.117, F0Z = -0.015, R0Y = 0.895;
const rad = d => d * Math.PI / 180;
const fwdOf = yaw => [Math.sin(rad(yaw)), Math.cos(rad(yaw))], latOf = yaw => [Math.cos(rad(yaw)), -Math.sin(rad(yaw))];
// houding uit de stand van beide voeten; o: { lift: {l,r}, pitch: {l,r}, lean, low, rail: { x, y(z), side, w } }
function walkPose(F, o = {}) {
  const yaw = (F.l.yaw + F.r.yaw) / 2, [fx, fz] = fwdOf(yaw), [lx, lz] = latOf(yaw);
  const px = (F.l.x + F.r.x) / 2, pz = (F.l.z + F.r.z) / 2 - 0.02 * fz, ground = (F.l.y + F.r.y) / 2;
  const foot = sd => { const f = F[sd], lift = (o.lift || {})[sd] || 0; return [f.x - (sd === 'l' ? F0X : -F0X), f.z - F0Z, f.y + lift, (o.pitch || {})[sd] || 0, f.yaw]; };
  // armzwaai: tegengesteld aan het been dat voor staat
  const lead = ((F.l.x - F.r.x) * fx + (F.l.z - F.r.z) * fz);
  const hand = (sd, sg) => {
    const sw = -sg * lead * 0.35, side = sg * 0.25;
    let t = [px + side * lx + (0.04 + sw) * fx, R0Y + ground - 0.03 - (o.low || 0) - 0.02, pz + side * lz + (0.04 + sw) * fz];
    const r = o.rail;
    if (r && r.side === sd && r.w > 0) {
      const hz = pz + 0.18 * fz, rt = [r.x, r.y(hz) + 0.02, hz];
      t = t.map((v, i) => v + (rt[i] - v) * r.w);
    }
    // naar de hand-IK-ruimte: t.o.v. de vloer tussen de voeten in rust
    return [t[0], t[1], t[2] - F0Z];
  };
  // bekken zakt zoveel als de paslengte vraagt (benen bijna gestrekt)
  // bekken zo hoog als beide (niet-zwaaiende) benen toelaten: heup binnen beenlengte van elke enkel
  const Lg = 0.775, lifted = o.lift || {};
  let py = R0Y + ground - 0.012;
  for (const sd of ['l', 'r']) {
    if (lifted[sd]) continue;
    const f = F[sd], hx = px + (sd === 'l' ? 0.09 : -0.09) * lx, hz = pz + (sd === 'l' ? 0.09 : -0.09) * lz, h2 = (f.x - hx) ** 2 + (f.z - hz) ** 2;
    py = Math.min(py, f.y + 0.1 + Math.sqrt(Math.max(0, Lg * Lg - h2)));
  }
  return mk({ root: [o.lean || 3, yaw, 0], neck: [-(o.lean || 3) * 0.6, 0, 0], pos: [px, py - R0Y - (o.low || 0), pz],
    feet: { l: foot('l'), r: foot('r') }, hands: { l: hand('l', 1), r: hand('r', -1), pole: [0.3, 0, -1] } });
}
// een reeks passen: ops = [{ step: 'l'|'r', to: {x,z,y,yaw}, t }, { wait: t }]; geeft [tijd, pose]-paren in seconden
function walkSeq(F0, ops, o = {}) {
  let F = { l: { ...F0.l }, r: { ...F0.r } }, t = 0; const out = [[0, walkPose(F, o.at ? o.at(F) : o)]];
  const opt = FF => (o.at ? o.at(FF) : o);
  for (const op of ops) {
    if (op.wait) { t += op.wait; out.push([t, walkPose(F, opt(F))]); continue; }
    const sd = op.step, a = F[sd], b = { ...a, ...op.to }, up = Math.max(0, b.y - a.y), dur = op.t || 0.6;
    const at = u => ({ x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u, y: a.y + (b.y - a.y) * u, yaw: a.yaw + (b.yaw - a.yaw) * u });
    for (const [u, lift, pitch] of [[0.15, 0.03, 18], [0.4, 0.09 + up * 0.6, 10], [0.7, 0.07 + up * 0.3, -4], [1, 0, 0]]) {
      const G = { ...F, [sd]: at(u) };
      out.push([t + dur * u, walkPose(G, { ...opt(G), lift: { [sd]: lift }, pitch: { [sd]: pitch } })]);
    }
    F = { ...F, [sd]: b }; t += dur;
  }
  return { keys: out, F, t };
}

export const EX3D = {
  // armen ontspannen langs het lichaam; hielen omhoog, de tenen blijven op hun plek (voet draait om de bal van de voet)
  kuit: { dur: 3.2, view: 'side', floor: false, keys: (() => {
    const A = s({ Arm: [0, 0, 5], Fore: [-6, 0, 0] });
    const down = mk(A, { pos: [0, -0.008, 0], feet: { l: [0, 0], r: [0, 0] } });
    const up = mk(A, { pos: [0, 0.058, 0.035], feet: { l: [0, 0.086, 0.066, 38], r: [0, 0.086, 0.066, 38] }, sym: { Arm: [0, 0, 5], Fore: [-6, 0, 0], Toe: [-38, 0, 0] } });
    return rep(down, up);
  })() },

  zijbeen: { dur: 3.6, view: 'front', keys: rep(
    mk(s(HIPS)),
    mk(s(HIPS), { pos: [-0.06, 0, 0], root: [0, 0, 6], spine: [0, 0, 5], spine1: [0, 0, 4], neck: [0, 0, -7], head: [0, 0, -4], lThigh: [0, 0, 32], rThigh: [0, 0, -6], rFoot: [0, 0, 6], lFoot: [0, 0, -10] })) },

  // been naar achter; handen houden de leuning van een stoel vast, het staande been blijft op zijn plek
  achterbeen: { dur: 3.6, props: ['chairback-front'], view: 'side', floor: false, keys: (() => {
    const H = { hands: { l: [0.19, 1.0, 0.25], r: [-0.19, 1.0, 0.25], pole: [0.5, -0.3, -1] } };
    return rep(mk(H, { pos: [0, -0.012, 0], feet: { l: [0, 0], r: [0, 0] } }),
      mk(H, { pos: [0, -0.02, -0.05], root: [12, 0, 0], spine: [-4, 0, 0], neck: [-6, 0, 0], feet: { r: [0, 0] }, lThigh: [38, 0, 0], lCalf: [8, 0, 0], lFoot: [20, 0, 0] }));
  })() },

  uitval: { dur: 5, view: 'side', keys: rep(
    mk(s(HIPS)),
    mk(s(HIPS), { lThigh: [-88, 0, 2], lCalf: [92, 0, 0], lFoot: [-4, 0, 0], rThigh: [22, 0, -2], rCalf: [92, 0, 0], rFoot: [50, 0, 0], rToe: [-50, 0, 0], pos: [0, 0, 0.25] }), 0.1) },

  // step-up op een traptree (18 cm): links op, rechts bij, rechts terug, links terug; elke voet staat vast waar hij neerkomt
  step: { smooth: true, props: ['step'], view: 'side', floor: false, ...(() => {
    const W = 0.1, ft = (x, z, y = 0) => ({ x, z, y, yaw: 0 }), Z0 = -0.04, Z1 = 0.36, H = 0.18;
    const w = walkSeq({ l: ft(W, Z0), r: ft(-W, Z0) }, [{ wait: 0.25 },
      { step: 'l', to: ft(W, Z1, H), t: 0.9 }, { step: 'r', to: ft(-W, Z1, H), t: 0.9 }, { wait: 0.3 },
      { step: 'r', to: ft(-W, Z0, 0), t: 0.9 }, { step: 'l', to: ft(W, Z0, 0), t: 0.9 }, { wait: 0.25 }], { at: F => ({ lean: F.l.y !== F.r.y ? 7 : 3 }) });
    return { dur: w.t, keys: w.keys.map(([t, p]) => [t / w.t, p]) };
  })() },

  // bruggetje: schouders en voeten blijven op de mat (voeten plat, hakken op de mat), het bekken gaat omhoog
  brug: { dur: 4, props: ['mat'], view: 'side', floor: false, keys: (() => {
    const F = { feet: { l: [-0.005, 0.47, 0.014], r: [0.005, 0.47, 0.014] } }, A = s({ Arm: [0, 0, 12] });
    return rep(mk(BACK, A, F, { pos: [0, -0.737, 0] }),
      mk({ root: [-125, 0, 0], spine: [10, 0, 0], spine1: [10, 0, 0], spine2: [10, 0, 0], pos: [0, -0.571, -0.03] }, A, F));
  })() },

  druk: { dur: 3.6, view: 'front', bottles: true, keys: rep(
    mk(s({ Arm: [0, 0, 80], Fore: [0, 0, 95], Hand: [0, 0, 0], Clav: [0, 0, 6] })),
    mk(s({ Arm: [0, 0, 150], Fore: [0, 0, 12], Clav: [0, 0, 22] }))) },

  // rechtop; handen draaien een ronde cirkel naast het lichaam (zijaanzicht, kijkend naar rechts: tegen de klok in):
  // onder -> van je af naar voren -> omhoog -> naar je toe -> omlaag (Marijn 5-12); flessen met de dop naar boven
  roei: { smooth: true, dur: 3.6, view: 'side', bottles: true, bottleUp: true, keys: loop(...ring([[12, -45], [-25, -15], [-60, -10], [-80, -45], [-30, -130], [20, -100]], 24)
    .map(([a, f]) => mk(s({ Arm: [a, 0, 10], Fore: [f, 0, 0] })))) },

  // stoel op zithoogte; handen op de voorrand, voeten vast; armen strekken duwt het lichaam omhoog
  dip: { dur: 3.6, props: ['chair-behind'], view: 'side', keys: rep(
    mk(s({ Arm: [15, 0, -6], Fore: [-5, 0, 0], Hand: [-80, 0, 0] }), { pos: [0, -0.39, 0], palmDown: 1, feet: { l: [0, 0.5], r: [0, 0.5] } }),
    mk(s({ Arm: [55, 0, -10], Fore: [-80, 0, 0], Hand: [-80, 0, 0] }), { root: [20, 0, 0], neck: [-12, 0, 0], head: [-6, 0, 0], pos: [0, -0.57, -0.05], palmDown: 1, feet: { l: [0, 0.5], r: [0, 0.5] } })) },

  schouderblad: { dur: 3, view: 'quarter', keys: rep(
    mk(s({ Arm: [-10, 0, 10], Fore: [-90, 0, 0] })),
    mk(s({ Arm: [30, 0, 14], Fore: [-90, 0, 0], Clav: [0, 14, 0] }), { spine2: [-4, 0, 0] })) },

  knieheffen: { dur: 3.2, view: 'side', keys: alt(
    mk(s(HIPS)),
    mk(s(HIPS), { lThigh: [-92, 0, 2], lCalf: [92, 0, 0], lFoot: [10, 0, 0] }),
    mk(s(HIPS), { rThigh: [-92, 0, -2], rCalf: [92, 0, 0], rFoot: [10, 0, 0] })) },

  nek: { dur: 6, view: 'front', keys: alt(
    mk(),
    mk({ neck: [0, 18, 0], head: [0, 22, 0] }),
    mk({ neck: [0, -18, 0], head: [0, -22, 0] })) },

  jack: { dur: 1.6, view: 'front', keys: [
    [0, mk()], [0.12, mk(s({ Thigh: [-8, 0, 0], Calf: [16, 0, 0], Foot: [-8, 0, 0] }))],
    [0.27, mk(s({ Arm: [0, 0, 90], Fore: [0, 0, 0], Thigh: [0, 0, 8], Foot: [0, 0, -8] }), { g: 0.07 })],
    [0.42, mk(s({ Arm: [0, 0, 165], Fore: [0, 0, 5], Thigh: [-8, 0, 14], Calf: [16, 0, 0], Foot: [-8, 0, -14] }))],
    [0.55, mk(s({ Arm: [0, 0, 165], Fore: [0, 0, 5], Thigh: [0, 0, 14], Foot: [0, 0, -14] }))],
    [0.7, mk(s({ Arm: [0, 0, 90], Fore: [0, 0, 0], Thigh: [0, 0, 8], Foot: [0, 0, -8] }), { g: 0.07 })],
    [0.85, mk(s({ Thigh: [-8, 0, 0], Calf: [16, 0, 0], Foot: [-8, 0, 0] }))], [1, mk()]] },

  // vloeiend draaien vanuit de romp, bekken en voeten stil, handen dicht tegen de borst
  draaien: { smooth: true, dur: 5, view: 'front', keys: loop(...[...Array(16).keys()].map(i => {
    const r = Math.sin(i * Math.PI / 8);
    return mk(s({ Arm: [-80, 0, 14], Fore: [0, 0, -95], Hand: [0, 0, 0] }), sp(0, 16 * r, 0), { neck: [0, 6 * r, 0], feet: { l: [0.03, 0], r: [-0.03, 0] } });
  })) },

  // op één been staan: gewicht verplaatsen, knie omhoog, rustig balanceren; standvoet plat
  eenbeen: { smooth: true, dur: 10, view: 'front', keys: (() => {
    const A = s({ Arm: [0, 0, 18], Fore: [-15, 0, 0] });
    const st = (dx, lf, rf, sw = 0) => mk(A, { pos: [dx, -0.02, 0], root: [0, 0, sw], spine: [0, 0, -sw], feet: { l: lf, r: rf } });
    const D = [0.02, 0, 0], UP = [-0.05, 0.2, 0.38];
    return [[0, st(0, D, [-0.02, 0, 0])], [0.06, st(-0.07, D, [-0.02, 0, 0])],
      [0.14, st(-0.08, UP, [-0.02, 0, 0])], [0.25, st(-0.08, UP, [-0.02, 0, 0], 1.5)], [0.36, st(-0.08, UP, [-0.02, 0, 0], -1.5)],
      [0.44, st(-0.07, D, [-0.02, 0, 0])], [0.5, st(0, D, [-0.02, 0, 0])], [0.56, st(0.07, D, [-0.02, 0, 0])],
      [0.64, st(0.08, D, [0.05, 0.2, 0.38])], [0.75, st(0.08, D, [0.05, 0.2, 0.38], -1.5)], [0.86, st(0.08, D, [0.05, 0.2, 0.38], 1.5)],
      [0.94, st(0.07, D, [-0.02, 0, 0])], [1, st(0, D, [-0.02, 0, 0])]];
  })() },

  kever: { dur: 4.4, props: ['mat'], view: 'side', keys: alt(
    mk(BACK, s({ Thigh: [-90, 0, 4], Calf: [90, 0, 0], Foot: [-10, 0, 0], Arm: [-90, 0, 4], Fore: [0, 0, 0] })),
    mk(BACK, s({ Thigh: [-90, 0, 4], Calf: [90, 0, 0], Foot: [-10, 0, 0], Arm: [-90, 0, 4], Fore: [0, 0, 0] }),
      { lArm: [-175, 0, 4], rThigh: [-18, 0, -4], rCalf: [6, 0, 0] }),
    mk(BACK, s({ Thigh: [-90, 0, 4], Calf: [90, 0, 0], Foot: [-10, 0, 0], Arm: [-90, 0, 4], Fore: [0, 0, 0] }),
      { rArm: [-175, 0, -4], lThigh: [-18, 0, 4], lCalf: [6, 0, 0] })) },

  vogelhond: { dur: 4.4, props: ['mat'], view: 'side', keys: alt(
    mk(FOURS()),
    mk(FOURS(), { lArm: [-175, 0, 4], lHand: [0, 0, 0], rThigh: [0, 0, -3], rCalf: [6, 0, 0], neck: [-30, 0, 0] }),
    mk(FOURS(), { rArm: [-175, 0, -4], rHand: [0, 0, 0], lThigh: [0, 0, 3], lCalf: [6, 0, 0], neck: [-30, 0, 0] })) },

  // rustig naar links en rechts buigen; hand glijdt langs het been, voeten blijven staan
  zijbuig: { smooth: true, dur: 7, view: 'front', keys: loop(...[...Array(16).keys()].map(i => {
    const r = Math.sin(i * Math.PI / 8);
    return mk(sp(0, 0, 9 * r), { neck: [0, 0, 3 * r], root: [0, 0, 2 * r], pos: [-0.03 * r, -0.01, 0],
      lArm: [0, 0, 4 - 14 * r], rArm: [0, 0, -4 - 14 * r], lFore: [-10, 0, 0], rFore: [-10, 0, 0],
      feet: { l: [0.05, 0], r: [-0.05, 0] } });
  })) },

  beenheffen: { dur: 4, props: ['mat'], view: 'side', keys: rep(
    mk(BACK, s({ Arm: [0, 0, 12], Foot: [10, 0, 0] })),
    mk(BACK, s({ Arm: [0, 0, 12], Thigh: [-72, 0, 2], Foot: [10, 0, 0] }))) },

  hielen: { smooth: true, dur: 2.6, view: 'side', keys: loop(...[...Array(16).keys()].map(i => {
    const r = Math.sin(i * Math.PI / 8), L = Math.max(0, r), R = Math.max(0, -r);
    return mk(s({ Fore: [-80, 0, 0] }), {
      lThigh: [10 * L, 0, 0], lCalf: [115 * L, 0, 0], lFoot: [28 * L, 0, 0],
      rThigh: [10 * R, 0, 0], rCalf: [115 * R, 0, 0], rFoot: [28 * R, 0, 0],
      lArm: [-10 + 28 * r, 0, 4], rArm: [-10 - 28 * r, 0, -4] });
  })) },

  knieelleboog: { dur: 2.4, view: 'quarter', keys: alt(
    mk(s(HEAD)),
    mk(s(HEAD), sp(10, -10, 0), { lThigh: [-88, 0, -10], lCalf: [95, 0, 0] }),
    mk(s(HEAD), sp(10, 10, 0), { rThigh: [-88, 0, 10], rCalf: [95, 0, 0] })) },

  // handen en de voet van het gestrekte been blijven op de grond; de knie komt naar de borst zonder de vloer te raken
  mountain: { smooth: true, dur: 2.6, props: ['mat'], view: 'side', floor: false, keys: (() => {
    const B = { root: [69, 0, 0], neck: [-20, 0, 0], pos: [0, -0.5, 0], palmDown: 1 }, S = s({ Arm: [-69, 0, 4], Fore: [0, 0, 0], Hand: [-70, 0, 0], Foot: [40, 0, 0], Toe: [-60, 0, 0] });
    return alt(mk(B, S), mk(B, S, { lThigh: [-105, 0, 4], lCalf: [130, 0, 0], lFoot: [30, 0, 0] }), mk(B, S, { rThigh: [-105, 0, -4], rCalf: [130, 0, 0], rFoot: [30, 0, 0] }));
  })() },

  koord: { pingpong: true, dur: 4.2, props: ['line'], view: 'quarter', keys: lineWalk({ Arm: [0, 0, 70] }) },

  // tandemlopen: hiel steeds tegen de punt van de andere schoen, armen iets uit voor de balans
  tandem: { pingpong: true, dur: 5, view: 'quarter', keys: lineWalk({ Arm: [0, 0, 22], Fore: [-15, 0, 0] }) },

  verplaatsen: { dur: 4.4, view: 'front', keys: alt(
    mk(s(HIPS), stance({ w: 0.13, low: 0.03 })),
    mk(s(HIPS), stance({ dx: 0.15, rz: -3, w: 0.13, low: 0.06 }), { spine: [0, 0, -4] }),
    mk(s(HIPS), stance({ dx: -0.15, rz: 3, w: 0.13, low: 0.06 }), { spine: [0, 0, 4] })) },

  klok: { dur: 6, view: 'quarter', keys: loop(
    mk(s(HIPS), { rThigh: [-14, 0, 0], rCalf: [24, 0, 0], rFoot: [-10, 0, 0], lThigh: [-48, 0, 0], lCalf: [10, 0, 0], lFoot: [20, 0, 0] }),
    mk(s(HIPS), { rThigh: [-14, 0, 0], rCalf: [24, 0, 0], rFoot: [-10, 0, 0], lThigh: [0, 0, 40], lCalf: [10, 0, 0] }),
    mk(s(HIPS), { rThigh: [-14, 0, 0], rCalf: [24, 0, 0], rFoot: [-10, 0, 0], lThigh: [34, 0, 0], lCalf: [10, 0, 0], spine: [8, 0, 0] }),
    mk(s(HIPS), { rThigh: [-6, 0, 0], rCalf: [10, 0, 0], lThigh: [-20, 0, 0], lCalf: [60, 0, 0] })) },

  schouderrol: { dur: 2.6, view: 'quarter', keys: loop(
    mk(),
    mk(s({ Clav: [0, -14, 4] })),
    mk(s({ Clav: [0, 0, 22] })),
    mk(s({ Clav: [0, 16, 6] }))) },

  // armcirkels: armen gestrekt zijwaarts op schouderhoogte, kleine cirkels vanuit de schouders (naar voren, omhoog, terug, omlaag)
  // twee rondjes naar voren, dan twee rondjes naar achteren
  armcirkel: { smooth: true, dur: 9.6, view: 'quarter', keys: loop(...[...Array(64).keys()].map(i => {
    const t = (i < 32 ? i : 64 - i) * Math.PI / 8;
    return mk(s({ Arm: [0, -14 * Math.cos(t), 86 + 14 * Math.sin(t)], Fore: [0, 0, 0], Hand: [0, 0, 0] }));
  })) },

  heup: { smooth: true, dur: 4.8, view: 'quarter', keys: loop(...[0, 1, 2, 3, 4, 5, 6, 7].map(i => {
    const t = i * Math.PI / 4, c = Math.cos(t), n = Math.sin(t);
    // handen op de heupen: ze gaan mee met het bekken
    const dx = 0.11 * c, dz = 0.08 * n, hy = 0.93;
    return mk(stance({ dx, dz, rx: -9 * n, rz: 9 * c, w: 0.07, low: 0.05 }), { spine: [6 * n, 0, -7 * c], spine1: [4 * n, 0, -5 * c],
      hands: { l: [0.2 + dx * 0.9, hy - 0.012 * c, -0.01 + dz * 0.9], r: [-0.2 + dx * 0.9, hy + 0.012 * c, -0.01 + dz * 0.9], pole: [1, 0, -0.7] } });
  })) },

  hamstring: { dur: 5, props: ['chair-seat'], view: 'side', floor: false, keys: rep(
    mk(s({ Thigh: [-88, 0, 6], Calf: [88, 0, 0], Arm: [-30, 0, 6], Fore: [-30, 0, 0] }), { lCalf: [4, 0, 0], lFoot: [-25, 0, 0], lThigh: [-80, 0, 4], pos: [0, -0.385, 0] }),
    mk(s({ Thigh: [-88, 0, 6], Calf: [88, 0, 0], Arm: [-62, 0, 6], Fore: [-10, 0, 0] }), { lCalf: [4, 0, 0], lFoot: [-25, 0, 0], lThigh: [-80, 0, 4], pos: [0, -0.385, 0], spine: [14, 0, 0], spine1: [12, 0, 0], spine2: [8, 0, 0], neck: [-12, 0, 0] }), 0.08) },

  // voorste been gebogen, achterste been gestrekt; beide voeten blijven plat op de grond, handen tegen de muur
  kuitrek: { dur: 5, props: ['wall'], view: 'side', keys: rep(
    mk({ root: [8, 0, 0], pos: [0, -0.03, 0.02], feet: { l: [0, 0.3], r: [0, -0.32] } }, s({ Arm: [-82, 0, 6], Fore: [-12, 0, 0], Hand: [-70, 0, 0] })),
    mk({ root: [14, 0, 0], pos: [0, -0.07, 0.1], feet: { l: [0, 0.3], r: [0, -0.32] } }, s({ Arm: [-56, 0, 6], Fore: [-82, 0, 0], Hand: [-50, 0, 0] })), 0.08) },

  // staand been en bekken staan stil; de knie buigt eerst (voet komt recht omhoog, niet over de vloer), dan pakt de hand de enkel
  bovenbeen: { dur: 5.4, view: 'side', floor: false, keys: (() => {
    const B = { pos: [0, -0.005, 0], feet: { r: [0, 0] } };
    const a = mk(B, { rArm: [0, 0, -12] }), m = mk(B, { rArm: [-6, 0, -25], lThigh: [-14, 0, 0], lCalf: [95, 0, 0], lFoot: [15, 0, 0], lArm: [10, 0, -10] });
    const b = mk(B, { rArm: [-10, 0, -35], rFore: [-10, 0, 0], lThigh: [6, 0, 0], lCalf: [150, 0, 0], lFoot: [40, 0, 0], lArm: [18, 0, -20], lFore: [-5, 0, 0] });
    return [[0, a], [0.08, a], [0.24, m], [0.38, b], [0.62, b], [0.76, m], [0.92, a], [1, a]];
  })() },

  borst: { dur: 4.4, view: 'side', keys: rep(
    mk(),
    mk(s({ Arm: [48, 0, -14], Fore: [-6, 0, -16], Clav: [0, 16, 0] }), { spine2: [-8, 0, 0], neck: [-6, 0, 0] }), 0.1) },

  katkoe: { dur: 5, props: ['mat'], view: 'side', keys: rep(
    mk(FOURS({ sym: { Thigh: [-104, 0, 3] }, root: [96, 0, 0], spine: [-9, 0, 0], spine1: [-9, 0, 0], spine2: [4, 0, 0], neck: [-40, 0, 0] })),
    mk(FOURS({ sym: { Thigh: [-78, 0, 3] }, root: [70, 0, 0], spine: [9, 0, 0], spine1: [9, 0, 0], spine2: [-6, 0, 0], neck: [10, 0, 0], head: [10, 0, 0] })), 0.12) },

  // ---- nieuwe oefeningen (dec 2026)
  // bicepscurl: ellebogen blijven langs het lichaam, flessen naar de schouders
  curl: { dur: 3.4, view: 'side', bottles: true, keys: rep(
    mk(s({ Arm: [-4, 0, 6], Fore: [-8, 0, 0] }), stance()),
    mk(s({ Arm: [-10, 0, 6], Fore: [-125, 0, 0], Hand: [-10, 0, 0] }), stance())) },

  // armen gestrekt naar voren tot schouderhoogte
  armheffen: { dur: 3.6, view: 'side', bottles: true, keys: rep(
    mk(s({ Arm: [-4, 0, 6], Fore: [-6, 0, 0] }), stance()),
    mk(s({ Arm: [-88, 0, 8], Fore: [-4, 0, 0], Clav: [0, 0, 4] }), stance())) },

  // rug tegen de muur, voeten vast; zakken tot de knieën haaks staan, blijven zitten, weer omhoog
  muurzit: { dur: 9, props: ['wall-back'], view: 'side', floor: false, keys: (() => {
    const A = s({ Arm: [-6, 0, 8], Fore: [-12, 0, 0] }), F = { feet: { l: [0.02, 0.46], r: [-0.02, 0.46] } };
    const up = mk(A, F, { pos: [0, -0.13, 0] }), sit = mk(A, F, { pos: [0, -0.40, 0] }), breathe = mk(A, F, { pos: [0, -0.40, 0], spine2: [-2, 0, 0] });
    return [[0, up], [0.08, up], [0.25, sit], [0.45, breathe], [0.62, sit], [0.8, sit], [0.95, up], [1, up]];
  })() },

  // onderarmplank: ellebogen onder de schouders, lichaam in één lijn; rustig doorademen
  plank: { dur: 4, props: ['mat'], view: 'side', keys: (() => {
    const B = a => ({ root: [80, 0, 0], neck: [-25, 0, 0], palmDown: 1, spine2: [a, 0, 0], sym: { Arm: [-80, 0, 6], Fore: [-90, 0, 0], Foot: [40, 0, 0], Toe: [-60, 0, 0] } });
    return [[0, mk(B(0))], [0.45, mk(B(-2))], [1, mk(B(0))]];
  })() },

  // push-up: handen iets breder dan de schouders blijven op hun plek, tenen ook; het lichaam draait om de tenen
  pushup: { dur: 3, props: ['mat'], view: 'side', floor: false, keys: (() => {
    const S = { neck: [-20, 0, 0], palmDown: 1, hands: { l: [0.35, 0.042, 0.525], r: [-0.35, 0.042, 0.525], pole: [0.6, 0, -1] },
      sym: { Hand: [-70, 0, 0], Foot: [40, 0, 0], Toe: [-60, 0, 0] } };
    return rep(mk(S, { root: [70, 0, 0], pos: [0, -0.5, 0] }), mk(S, { root: [84, 0, 0], pos: [0, -0.725, 0.062] }), 0.1);
  })() },

  // burpee: hurken met handen op de grond, terugspringen naar een plank, terug naar hurken, opspringen met armen omhoog.
  // handen en voeten worden op hun plek gezet (IK), dus ze glijden niet
  burpee: { dur: 5.2, props: ['mat'], view: 'side', floor: false, keys: (() => {
    const pole = [0.6, 0, -1], HD = { l: [0.25, 0.042, 0.4], r: [-0.25, 0.042, 0.4], pole };
    const stand = mk({ pos: [0, -0.02, 0], feet: { l: [0, 0], r: [0, 0] }, hands: { l: [0.29, 0.87, 0.05], r: [-0.29, 0.87, 0.05], pole } });
    const squat = mk({ root: [58, 0, 0], neck: [-34, 0, 0], head: [-10, 0, 0], pos: [0, -0.6, -0.12], palmDown: 1, hands: HD, feet: { l: [0, 0], r: [0, 0] } }, s({ Toe: [0, 0, 0] }));
    const hop = mk({ root: [72, 0, 0], neck: [-24, 0, 0], pos: [0, -0.46, -0.13], palmDown: 1, hands: HD, feet: { l: [-0.01, -0.8, 0.2, 95], r: [0.01, -0.8, 0.2, 95] } }, s({ Toe: [-30, 0, 0] }));
    const plank = mk({ root: [70, 0, 0], neck: [-20, 0, 0], pos: [0, -0.5, -0.125], palmDown: 1, hands: HD, feet: { l: [-0.02, -0.86, 0.03, 110], r: [0.02, -0.86, 0.03, 110] } }, s({ Toe: [-60, 0, 0] }));
    const jump = mk({ pos: [0, 0.07, 0], feet: { l: [0, 0, 0.09, 12], r: [0, 0, 0.09, 12] }, hands: { l: [0.2, 1.96, 0.1], r: [-0.2, 1.96, 0.1], pole } });
    const tuck = mk({ root: [80, 0, 0], neck: [-24, 0, 0], pos: [0, -0.37, -0.16], palmDown: 1, hands: HD, feet: { l: [-0.01, -0.3, 0.16, 50], r: [0.01, -0.3, 0.16, 50] } }, s({ Toe: [-15, 0, 0] }));
    return [[0, stand], [0.06, stand], [0.2, squat], [0.25, tuck], [0.3, hop], [0.37, plank], [0.5, plank], [0.57, hop], [0.62, tuck], [0.68, squat], [0.84, jump], [0.92, stand], [1, stand]];
  })() },

  // schaatssprong: zijwaarts afzetten en op één been landen, het andere been kruist erachter; licht voorovergebogen, armen zwaaien mee
  schaats: { dur: 2.6, view: 'quarter', floor: false, keys: (() => {
    const W = 0.36;
    // op het linkerbeen geland, rechtervoet achter-links, armen zwaaien naar links
    const landL = { root: [26, 0, 6], spine: [6, -6, 0], neck: [-22, 0, -4], head: [-6, 0, 0], pos: [W, -0.16, 0],
      feet: { l: [W - 0.02, 0, 0], r: [W + HW + 0.02, -0.34, 0.12, 40] },
      rArm: [-55, 20, -15], rFore: [-30, 0, 0], lArm: [30, 0, 30], lFore: [-20, 0, 0] };
    const air = { root: [22, 0, 0], spine: [6, 0, 0], neck: [-18, 0, 0], head: [-4, 0, 0], pos: [0, -0.04, 0],
      feet: { l: [0.02, -0.04, 0.1, 15], r: [-0.02, -0.04, 0.1, 15] }, sym: { Arm: [-10, 0, 25], Fore: [-30, 0, 0] } };
    const push = { ...landL, pos: [W - 0.04, -0.12, 0], root: [24, 0, 4] };
    const landR = flip(landL), pushR = flip(push);
    return [[0, mk(landL)], [0.14, mk(landL)], [0.2, mk(push)], [0.25, mk(air)], [0.32, mk(landR)], [0.36, mk({ ...landR, pos: [-W, -0.2, 0] })], [0.42, mk(landR)],
      [0.64, mk(landR)], [0.7, mk(pushR)], [0.75, mk(air)], [0.82, mk(landL)], [0.86, mk({ ...landL, pos: [W, -0.2, 0] })], [0.92, mk(landL)], [1, mk(landL)]];
  })() },

  // stap-tik opzij: linkervoet stapt opzij, rechtervoet tikt bij; daarna terug naar rechts
  staptik: { smooth: true, dur: 3.2, view: 'front', floor: false, keys: (() => {
    const X = 0.4, c = 0.075;
    const lf = (x, dy = 0) => [x + c - HW, 0, dy], rf = (x, dy = 0) => [x - c + HW, 0, dy];
    const at = (px, l, r, sw) => mk({ pos: [px, -0.05 - 0.015 * Math.abs(Math.sin(sw * Math.PI)), 0], root: [0, 0, 0],
      feet: { l, r }, sym: { Arm: [-12, 0, 10], Fore: [-70, 0, 0] }, lArm: [-12 - 18 * sw, 0, 10], rArm: [-12 + 18 * sw, 0, -10] });
    // links opzij
    const keys = [[0, at(0, lf(0), rf(0), 0)],
      [0.08, at(0.03, lf(0.13, 0.06), rf(0), 0.4)], [0.17, at(0.16, lf(X, 0.02), rf(0), 0.8)], [0.22, at(0.28, lf(X), rf(0), 1)],
      [0.3, at(X - 0.04, lf(X), rf(X / 2, 0.07), 0.6)], [0.38, at(X, lf(X), rf(X - 0.02, 0.01), 0.1)], [0.46, at(X, lf(X), rf(X - 0.02, 0.04), 0)],
      // rechts terug
      [0.54, at(X - 0.03, lf(X), rf(X - 0.13, 0.06), -0.4)], [0.63, at(X - 0.16, lf(X), rf(0, 0.02), -0.8)], [0.68, at(X - 0.28, lf(X), rf(0), -1)],
      [0.76, at(0.04, lf(X / 2, 0.07), rf(0), -0.6)], [0.84, at(0, lf(0.02, 0.01), rf(0), -0.1)], [0.92, at(0, lf(0.02, 0.04), rf(0), 0)], [1, at(0, lf(0), rf(0), 0)]];
    return keys;
  })() },

  // opstaan en lopen: opstaan uit de stoel, een paar meter lopen, omdraaien, teruglopen, omdraaien en weer gaan zitten
  opstalopen: { smooth: true, zoom: 1.6, props: ['chair-seat'], view: 'side', floor: false, ...(() => {
    const W = 0.12, FZ = 0.385, ft = (x, z, yaw = 0) => ({ x, z, y: 0, yaw });
    const seatFeet = { l: [0.139 - F0X, FZ - F0Z], r: [-0.139 + F0X, FZ - F0Z] };
    const thighs = (dz = 0) => ({ l: [0.16, 0.6, 0.25 + dz], r: [-0.16, 0.6, 0.25 + dz], pole: [0.6, 0, -1] });
    const sit = mk({ pos: [0, -0.385, 0], feet: seatFeet, hands: thighs(), sym: { Arm: [-30, 0, 10] } });
    const lean = mk({ root: [34, 0, 0], neck: [-24, 0, 0], pos: [0, -0.37, 0.06], feet: seatFeet, hands: thighs(0.1) });
    const rise = mk({ root: [26, 0, 0], neck: [-18, 0, 0], pos: [0, -0.2, 0.22], feet: seatFeet, hands: { l: [0.2, 0.7, 0.42], r: [-0.2, 0.7, 0.42], pole: [0.6, 0, -1] } });
    const F0 = { l: ft(0.139, FZ), r: ft(-0.139, FZ) };
    const w = walkSeq(F0, [{ wait: 0.3 },
      { step: 'l', to: ft(W, 0.95) }, { step: 'r', to: ft(-W, 1.5) }, { step: 'l', to: ft(W, 2.05) }, { step: 'r', to: ft(-W, 2.3), t: 0.5 },
      { step: 'l', to: ft(0.04, 2.12, 90), t: 0.55 }, { step: 'r', to: ft(W, 2.26, 180), t: 0.55 }, { step: 'l', to: ft(-W, 2.26, 180), t: 0.5 },
      { step: 'r', to: ft(W, 1.7, 180) }, { step: 'l', to: ft(-W, 1.15, 180) }, { step: 'r', to: ft(W, 0.62, 180) }, { step: 'l', to: ft(-W, 0.45, 180), t: 0.5 },
      { step: 'r', to: ft(0.04, 0.5, 90), t: 0.55 }, { step: 'l', to: ft(0.139, FZ, 0), t: 0.55 }, { step: 'r', to: ft(-0.139, FZ, 0), t: 0.5 }, { wait: 0.3 }]);
    const T0 = 2.2, T = T0 + w.t + 2.4;
    const keys = [[0, sit], [0.5, sit], [1.2, lean], [1.7, rise], ...w.keys.map(([t, p]) => [T0 + t, p]), [T0 + w.t + 0.7, rise], [T0 + w.t + 1.4, lean], [T0 + w.t + 2.0, sit], [T, sit]];
    return { dur: T, keys: keys.map(([t, p]) => [t / T, p]) };
  })() },

  // traplopen: drie treden op met de hand aan de leuning, omdraaien op het bordes, weer naar beneden en onderaan omdraaien
  trap: { smooth: true, zoom: 1.3, props: ['stairs'], view: 'side', floor: false, ...(() => {
    const W = 0.1, ft = (x, z, y = 0, yaw = 0) => ({ x, z, y, yaw }), RX = 0.55;
    const railY = z => 0.9 + Math.min(0.51, Math.max(0, (z - 0.02) * 0.607));
    const ramp = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a)));
    const at = F => {
      const pz = (F.l.z + F.r.z) / 2, yaw = (F.l.yaw + F.r.yaw) / 2, up = yaw < 90, h = (F.l.y + F.r.y) / 2;
      const w = up ? ramp(pz, -0.25, 0.05) * (1 - ramp(pz, 1.0, 1.2)) : ramp(pz, -0.05, 0.25) * (1 - ramp(pz, 1.05, 1.25));
      return { lean: up && h < 0.5 ? 7 : 2, rail: { x: RX, y: railY, side: up ? 'l' : 'r', w } };
    };
    const F0 = { l: ft(W, -0.2), r: ft(-W, -0.2) };
    const w = walkSeq(F0, [{ wait: 0.2 },
      { step: 'r', to: ft(-W, 0.37, 0.17), t: 0.75 }, { step: 'l', to: ft(W, 0.65, 0.34), t: 0.75 }, { step: 'r', to: ft(-W, 0.94, 0.51), t: 0.75 }, { step: 'l', to: ft(W, 1.2, 0.51), t: 0.6 },
      { step: 'r', to: ft(0.0, 1.38, 0.51, 90), t: 0.55 }, { step: 'l', to: ft(-W, 1.32, 0.51, 180), t: 0.55 }, { step: 'r', to: ft(W, 1.3, 0.51, 180), t: 0.5 },
      { step: 'l', to: ft(-W, 1.07, 0.51, 180), t: 0.55 }, { step: 'r', to: ft(W, 0.78, 0.34, 180), t: 0.7 }, { step: 'l', to: ft(-W, 0.5, 0.17, 180), t: 0.7 },
      { step: 'r', to: ft(W, 0.17, 0, 180), t: 0.7 }, { step: 'l', to: ft(-W, -0.12, 0, 180), t: 0.6 },
      { step: 'r', to: ft(0.0, -0.26, 0, 90), t: 0.55 }, { step: 'l', to: ft(W, -0.2, 0, 0), t: 0.55 }, { step: 'r', to: ft(-W, -0.2, 0, 0), t: 0.5 }, { wait: 0.2 }], { at });
    return { dur: w.t, keys: w.keys.map(([t, p]) => [t / w.t, p]) };
  })() },

  // rustige buikademhaling, zittend: handen op de buik; 4 tellen in (buik naar voren, borst iets open), 6 tellen uit
  adem: { dur: 10, props: ['chair-seat'], view: 'side', floor: false, keys: (() => {
    const seat = { pos: [0, -0.385, 0], feet: { l: [0.02, 0.4], r: [-0.02, 0.4] } };
    const out = mk(seat, { hands: { l: [0.085, 0.66, 0.165], r: [-0.085, 0.66, 0.165], pole: [1, -0.3, -0.6] }, head: [-2, 0, 0] });
    const inn = mk(seat, { hands: { l: [0.09, 0.665, 0.2], r: [-0.09, 0.665, 0.2], pole: [1, -0.3, -0.6] }, spine1: [-2, 0, 0], spine2: [-3, 0, 0], neck: [2, 0, 0], head: [-1, 0, 0], sym: { Clav: [0, 0, 2] } });
    return [[0, out], [0.4, inn], [1, out]];
  })() },

  // opstaan uit de stoel: armen gekruist, voeten blijven op hun plek; voorover leunen, omhoog duwen, rechtop staan (heen en terug)
  stoel: { pingpong: true, dur: 2.6, props: ['chair-seat'], view: 'side', floor: false, keys: (() => {
    const FZ = 0.36, F = { feet: { l: [0.13 - F0X + 0.01, FZ - F0Z], r: [-0.13 + F0X - 0.01, FZ - F0Z] } };
    const A = { sym: { Arm: [-30, 0, 12], Fore: [-115, 0, -55], Hand: [0, 0, 0] } };
    const sit = mk(A, F, { pos: [0, -0.385, 0] });
    const lean = mk(A, F, { root: [36, 0, 0], neck: [-26, 0, 0], head: [-6, 0, 0], pos: [0, -0.37, 0.07] });
    const lift = mk(A, F, { root: [32, 0, 0], neck: [-22, 0, 0], head: [-6, 0, 0], pos: [0, -0.26, 0.2] });
    const stand = mk(A, F, { root: [2, 0, 0], pos: [0, -0.012, FZ - 0.02] });
    return [[0, sit], [0.1, sit], [0.38, lean], [0.6, lift], [0.88, stand], [1, stand]];
  })() },

  // marcheren op de plaats: rustig tempo, knieën matig omhoog; de voet rolt af (hiel eerst los, landen op de voorvoet, dan plat); armen zwaaien licht mee
  marcheren: { smooth: true, dur: 1.3, view: 'quarter', floor: false, keys: (() => {
    const tbl = [[0, 0, 0], [0.06, 26, 0], [0.14, 20, 0.06], [0.25, 12, 0.105], [0.36, 14, 0.055], [0.44, 12, 0], [0.52, 0, 0], [1, 0, 0]];
    const at = u => { u = ((u % 1) + 1) % 1; let i = 0; while (tbl[i + 1][0] < u) i++; const [u0, p0, a0] = tbl[i], [u1, p1, a1] = tbl[i + 1], t = (u - u0) / (u1 - u0); return [p0 + (p1 - p0) * t, a0 + (a1 - a0) * t]; };
    // enkel t.o.v. de ruststand als de voet om de tenen kantelt (hiel omhoog), plus de hoogte in de lucht
    const foot = (u, sx) => { const [p, air] = at(u), r = p * Math.PI / 180; return [sx * 0.01, 0.092 * Math.sin(r) - 0.139 * Math.cos(r) + 0.139, 0.092 * Math.cos(r) + 0.139 * Math.sin(r) - 0.092 + air, p, 0]; };
    return [...Array(26).keys()].map(i => {
      const u = i / 26, w = Math.sin(2 * Math.PI * u);
      return [u, mk({ pos: [-0.012 * w, -0.012 - 0.006 * Math.abs(Math.cos(2 * Math.PI * u)), 0], root: [2, 0, -1.5 * w],
        feet: { l: foot(u, -1), r: foot(u + 0.5, 1) }, lArm: [16 * w, 0, 8], rArm: [-16 * w, 0, -8], lFore: [-68 + 6 * w, 0, 0], rFore: [-68 - 6 * w, 0, 0] })];
    }).concat([[1, null]]).map(([u, p], i, arr) => [u, p || arr[0][1]]);
  })() },
  // ---- aanvulling spiergroepen (dec 2026)
  // zijplank op de rechteronderarm (elleboog onder de schouder), voeten op elkaar op de grond; stil vasthouden, alleen rustig ademen
  zijplank: { dur: 4, zoom: 1.2, props: ['mat-side'], view: 'front', keys: (() => {
    const B = br => mk({ root: [0, 0, 74.5], neck: [0, 0, -12], head: [0, 0, -6], spine2: [-br, 0, 0],
      rArm: [0, 0, -74.5], rFore: [-90, 0, 0], rHand: [0, 0, 0], lArm: [10, 0, 30], lFore: [-60, 0, -110], lHand: [0, 0, 0],
      sym: { Thigh: [0, 0, -4], Foot: [10, 0, 0] } });
    return [[0, B(0)], [0.45, B(1)], [1, B(0)]];
  })() },
  // rugstrekken op de buik: armen gestrekt boven het hoofd; borst, armen en benen komen tegelijk een stukje los van de mat
  rugstrek: { dur: 4, props: ['mat'], view: 'side', keys: (() => {
    const A = (lift, leg) => mk({ root: [90, 0, 0], spine: [-lift * 0.4, 0, 0], spine1: [-lift * 0.4, 0, 0], spine2: [-lift * 0.3, 0, 0], neck: [-14 - lift * 0.2, 0, 0], head: [-6, 0, 0],
      sym: { Arm: [-172 + lift * 0.4, 0, 14], Fore: [-4, 0, 0], Hand: [0, 0, 0], Thigh: [leg, 0, 4], Calf: [3, 0, 0], Foot: [50, 0, 0] } });
    return rep(A(0, 0), A(34, 18), 0.15);
  })() },
  // op de rechterzij liggen, hoofd op de gestrekte arm (arm ligt op de mat); het bovenste been staat gebogen voor het lichaam, het onderste gestrekte been gaat omhoog
  binnenbeen: { dur: 3.6, props: ['mat-side'], view: 'high', keys: (() => {
    const B = up => mk({ root: [0, 0, 90], spine: [0, 0, -6], spine1: [0, 0, -6], neck: [0, 0, 14], head: [0, 0, 12], rArm: [0, 0, -140], rFore: [0, 0, 0],
      lArm: [-70, 0, -10], lFore: [-20, 0, 0], lHand: [-60, 0, 0], lThigh: [-75, 0, 0], lCalf: [80, 0, 0], rThigh: [0, 0, up], rCalf: [2, 0, 0], rFoot: [10, 0, 0] });
    return rep(B(0), B(24));
  })() },
  // heupbuigerrek staand: grote pas, achterste hiel los; bekken kantelt en schuift naar voren, arm aan de kant van het achterste been omhoog
  heupbuiger: { dur: 5, view: 'side', floor: false, keys: (() => {
    const F = { feet: { l: [0, 0.36], r: [0, -0.42, 0.05, 32] } };
    const a = mk(F, s(HIPS), { pos: [0, -0.06, 0], root: [-2, 0, 0] });
    const b = mk(F, { pos: [0, -0.12, 0.06], root: [-9, 0, 0], spine: [4, 0, -3], spine1: [2, 0, -3], spine2: [-2, 0, -2], lArm: [10, 0, 30], lFore: [-60, 0, -110], lHand: [0, 0, 0], rArm: [0, 0, -165], rFore: [0, 0, 0] });
    return rep(a, b, 0.1);
  })() },

  // billenrek zittend: linkerenkel op de rechterknie (knie naar buiten), met rechte rug voorover buigen; handen op knie en enkel
  billen: { dur: 5, props: ['chair-seat'], view: 'front', floor: false, keys: (() => {
    const seat = { pos: [0, -0.385, 0], feet: { r: [-0.03, 0.4], l: [-0.22, 0.36, 0.46, 0, 70] } };
    const a = mk(seat, { hands: { l: [0.2, 0.62, 0.42], r: [-0.05, 0.6, 0.44], pole: [0.6, -0.2, -1] } });
    const b = mk(seat, sp(11), { neck: [-14, 0, 0], hands: { l: [0.2, 0.6, 0.47], r: [-0.05, 0.58, 0.48], pole: [0.6, -0.2, -1] } });
    return rep(a, b, 0.1);
  })() },
  // rug draaien zittend: armen gekruist voor de borst, bekken blijft recht op de stoel; rustig naar rechts, even blijven, dan naar links
  rugdraai: { smooth: true, dur: 8, props: ['chair-seat'], view: 'front', floor: false, keys: loop(...[...Array(24).keys()].map(i => {
    const u = i / 24, r = Math.max(-1, Math.min(1, 1.35 * Math.sin(2 * Math.PI * u)));
    return mk({ pos: [0, -0.385, 0], feet: { l: [0.03, 0.4], r: [-0.03, 0.4] }, sym: { Arm: [-30, 0, 12], Fore: [-115, 0, -55], Hand: [0, 0, 0] } }, sp(0, 18 * r, 0), { neck: [0, 14 * r, 0], head: [0, 8 * r, 0] });
  })) },
  // binnenbeenrek: wijde stand, voeten iets naar buiten, handen op de bovenbenen; door één knie zakken en naar die kant schuiven, het andere been gestrekt
  binnenbeenrek: { dur: 6, view: 'front', floor: false, keys: (() => {
    const w = 0.3, feet = { feet: { l: [w, 0, 0, 0, 14], r: [-w, 0, 0, 0, -14] } };
    // handen rusten zichtbaar op de voorkant van de bovenbenen, net boven de knieën
    const at = (dx, low, lean) => mk(feet, { pos: [dx, -low, 0], root: [lean, 0, 0], neck: [-lean * 0.8, 0, 0], spine: [0, 0, -dx * 20], palmDown: 0.6,
      hands: { l: [w * 0.55 + dx * 0.5 + (dx > 0 ? 0.04 : 0), 0.56 - low * 0.75, 0.2 + (dx > 0 ? 0.05 : 0)], r: [-w * 0.55 + dx * 0.5 - (dx < 0 ? 0.04 : 0), 0.56 - low * 0.75, 0.2 + (dx < 0 ? 0.05 : 0)], pole: [0.9, 0, -0.4] } });
    return alt(at(0, 0.08, 4), at(0.25, 0.27, 10), at(-0.25, 0.27, 10));
  })() },
  // enkels en polsen draaien, zittend: één voet net van de grond maakt cirkels, tegelijk draaien beide handen rondjes; halverwege de andere voet
  enkelpols: { smooth: true, dur: 8, props: ['chair-seat'], view: 'quarter', floor: false, keys: (() => {
    const N = 32, keys = [];
    for (let i = 0; i < N; i++) {
      const u = i / N, t = 4 * Math.PI * u, left = u < 0.5, c = Math.cos(t), n = Math.sin(t);
      const lift = Math.min(1, Math.sin(Math.PI * ((u % 0.5) / 0.5)) * 3);
      const leg = (on) => on ? { Thigh: [-88 - 12 * lift, 0, 6], Calf: [88 - 50 * lift, 0, 0], Foot: [18 * c * lift, 0, 18 * n * lift] } : { Thigh: [-88, 0, 6], Calf: [88, 0, 0], Foot: [0, 0, 0] };
      const L = leg(left), Rg = leg(!left);
      keys.push([u, mk({ pos: [0, -0.385, 0], lThigh: L.Thigh, lCalf: L.Calf, lFoot: L.Foot, rThigh: mir(Rg.Thigh), rCalf: mir(Rg.Calf), rFoot: mir(Rg.Foot),
        sym: { Arm: [-18, 0, 10], Fore: [-72, 0, 0], Hand: [25 * n, 0, 25 * c] } })]);
    }
    return keys.concat([[1, keys[0][1]]]);
  })() }
};

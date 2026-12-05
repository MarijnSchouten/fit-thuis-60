// 3D-oefenspeler: realistisch figuur (Microsoft Rocketbox, MIT) met Mixamo-bewegingen of eigen bewegingen.
// Gebruik: const p = await createPlayer(element, { base: './3d/' }); await p.show('kuit'); p.setFigure('vrouw');
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { makeRig, makeClip, applyPose, pose, JOINTS } from './pose3d.js';
import { EX3D } from './oefeningen3d.js';
import { retarget } from './retarget.js';

// oefeningen met een Mixamo-beweging: id -> { anim: bestandsnaam, inPlace, view, props, bottles }
export const MIXAMO = {
  squat: { anim: 'squat', view: 'side' }
};
// oefeningen met opgenomen beweging uit de CMU-database (vrij te gebruiken): id -> opties
export const CMU = {
  knieheffen: { view: 'quarter', inPlace: true },
  boksen: { view: 'quarter', inPlace: true, pingpong: true, fist: true, noYaw: true },
  wandelen: { view: 'side', inPlace: true, noYaw: true, fix: { neck: [0, 0, 0], head: [0, 0, 0] }, damp: { Foot: 0.45, Toe0: 0.3, Spine: 0.4, Spine1: 0.4, Spine2: 0.4 } }
};

const Q = THREE.Quaternion, V = THREE.Vector3;
const wp = o => o.getWorldPosition(new V());
const wq = o => o.getWorldQuaternion(new Q());

/* ---------- kamer ---------- */
function plankTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024;
  const g = c.getContext('2d'), rows = 8, h = c.height / rows;
  for (let r = 0; r < rows; r++) {
    let x = -((r * 397) % 600);
    while (x < c.width) {
      const w = 420 + ((r * 131 + x) % 260), l = 62 + ((r * 7 + Math.floor(x)) % 9);
      g.fillStyle = `hsl(30, 38%, ${l}%)`; g.fillRect(x, r * h, w, h);
      for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(110,72,40,${0.04 + (i % 5) * 0.012})`; g.lineWidth = 1 + (i % 3); g.beginPath(); const yy = r * h + (i + 0.5) * h / 26 + Math.sin(i * 3.1 + x) * 2; g.moveTo(x, yy); g.bezierCurveTo(x + w * 0.3, yy + 3, x + w * 0.6, yy - 3, x + w, yy); g.stroke(); }
      g.fillStyle = 'rgba(70,45,25,.35)'; g.fillRect(x, r * h, 2, h);
      x += w;
    }
    g.fillStyle = 'rgba(70,45,25,.4)'; g.fillRect(0, r * h, c.width, 2);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); t.anisotropy = 8;
  return t;
}
function buildRoom(scene) {
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.MeshStandardMaterial({ map: plankTexture(), roughness: 0.62 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const wallMat = new THREE.MeshStandardMaterial({ color: '#ece6dc', roughness: 0.95 });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(10, 4), wallMat); wall.position.set(0, 2, -1.6); wall.receiveShadow = true; scene.add(wall);
  const wall2 = new THREE.Mesh(new THREE.PlaneGeometry(10, 4), wallMat); wall2.position.set(-2.4, 2, 1); wall2.rotation.y = Math.PI / 2; wall2.receiveShadow = true; scene.add(wall2);
  const skirt = new THREE.MeshStandardMaterial({ color: '#f7f4ee', roughness: 0.6 });
  const s1 = new THREE.Mesh(new THREE.BoxGeometry(10, 0.1, 0.02), skirt); s1.position.set(0, 0.05, -1.59); scene.add(s1);
  const s2 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.1, 10), skirt); s2.position.set(-2.39, 0.05, 1); scene.add(s2);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.32, 32), new THREE.MeshStandardMaterial({ color: '#d9cbb6', roughness: 0.8 }));
  pot.position.set(-1.95, 0.16, -1.2); pot.castShadow = pot.receiveShadow = true; scene.add(pot);
  const leafMat = new THREE.MeshStandardMaterial({ color: '#4f7f5a', roughness: 0.7, side: THREE.DoubleSide });
  for (let i = 0; i < 14; i++) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 8), leafMat);
    leaf.scale.set(0.45, 1.6, 0.12);
    const a = i * 2.4, hh = 0.45 + (i % 5) * 0.09;
    leaf.position.set(-1.95 + Math.cos(a) * 0.12, hh, -1.2 + Math.sin(a) * 0.12);
    leaf.rotation.set(Math.sin(a) * 0.6, a, Math.cos(a) * 0.6); leaf.castShadow = true; scene.add(leaf);
  }
}

/* ---------- rekwisieten (in de ruimte van het figuur: +z = voor, +x = links van de persoon) ---------- */
const MAT = {
  wood: new THREE.MeshStandardMaterial({ color: '#b98a5e', roughness: 0.55 }),
  woodDark: new THREE.MeshStandardMaterial({ color: '#8a6040', roughness: 0.6 }),
  top: new THREE.MeshStandardMaterial({ color: '#e8e4dc', roughness: 0.35 }),
  cab: new THREE.MeshStandardMaterial({ color: '#f4f1ea', roughness: 0.6 }),
  wall: new THREE.MeshStandardMaterial({ color: '#e6ded2', roughness: 0.95 }),
  mat: new THREE.MeshStandardMaterial({ color: '#3f8f8f', roughness: 0.9 }),
  tape: new THREE.MeshStandardMaterial({ color: '#e0a03a', roughness: 0.7 }),
  bottle: new THREE.MeshPhysicalMaterial({ color: '#7fc4d8', roughness: 0.1, transmission: 0.6, thickness: 0.05, transparent: true, opacity: 0.85 }),
  cap: new THREE.MeshStandardMaterial({ color: '#1f5f9a', roughness: 0.4 })
};
const box = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; return b; };
function chair(seatY, back = true) {
  const g = new THREE.Group(), s = 0.44;
  g.add(box(s, 0.04, s, MAT.wood, 0, seatY - 0.02, 0));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(box(0.035, seatY - 0.04, 0.035, MAT.woodDark, x * (s / 2 - 0.03), (seatY - 0.04) / 2, z * (s / 2 - 0.03)));
  if (back) { g.add(box(0.035, 0.45, 0.035, MAT.woodDark, -(s / 2 - 0.03), seatY + 0.22, -(s / 2 - 0.02))); g.add(box(0.035, 0.45, 0.035, MAT.woodDark, s / 2 - 0.03, seatY + 0.22, -(s / 2 - 0.02))); g.add(box(s, 0.12, 0.03, MAT.wood, 0, seatY + 0.4, -(s / 2 - 0.02))); }
  return g;
}
function makeProps(kind, P) {
  const g = new THREE.Group();
  const hands = [P.lHand, P.rHand], handY = Math.min(P.lHand.y, P.rHand.y), handZ = Math.max(P.lHand.z, P.rHand.z);
  if (kind === 'counter') {
    const top = handY - 0.04, z0 = handZ - 0.12;
    g.add(box(1.6, top - 0.04, 0.6, MAT.cab, 0, (top - 0.04) / 2, z0 + 0.32));
    g.add(box(1.7, 0.04, 0.64, MAT.top, 0, top - 0.02, z0 + 0.3));
  } else if (kind === 'wall') {
    g.add(box(2.4, 2.6, 0.08, MAT.wall, 0, 1.3, handZ + 0.06));
  } else if (kind === 'wall-back') {
    g.add(box(2.4, 2.6, 0.08, MAT.wall, 0, 1.3, P.root.z - 0.2));
  } else if (kind === 'chair-seat') {
    const c = chair(P.root.y - 0.13); c.position.set(0, 0, P.root.z - 0.08); g.add(c);
  } else if (kind === 'chair-behind') {
    const c = chair(handY - 0.03); c.position.set(0, 0, handZ - 0.19); g.add(c);
  } else if (kind === 'chairback-front') {
    // stoel voor de persoon, leuning naar de persoon toe; bovenkant leuning op handhoogte
    const c = chair(0.46); c.position.set(0, 0, handZ + 0.21); c.scale.y = (handY - 0.05) / 0.92; g.add(c);
  } else if (kind === 'chairback-r') {
    const c = chair(0.46); c.rotation.y = Math.PI; c.position.set(P.rHand.x, 0, P.rHand.z + 0.2);
    c.scale.y = (P.rHand.y - 0.02) / 0.92; g.add(c);
  } else if (kind === 'stairs') {
    // drie treden (17 cm hoog, 28 cm diep) naar een bordes, met een leuning links (gezien naar boven)
    for (let k = 1; k <= 3; k++) { const z0 = 0.3 + 0.28 * (k - 1), z1 = 1.8; g.add(box(0.9, 0.17, z1 - z0, MAT.wood, 0, 0.17 * k - 0.085, (z0 + z1) / 2)); }
    for (let k = 1; k <= 2; k++) { const b = box(0.9, 0.17 * k, 0.02, MAT.woodDark, 0, 0.085 * k, 0.3 + 0.28 * (k - 1) + 0.01); g.add(b); }
    const RX = 0.55, pts = [[0.02, 0.9], [0.86, 1.41], [1.75, 1.41]];
    for (let i = 0; i < 2; i++) {
      const [za, ya] = pts[i], [zb, yb] = pts[i + 1], len = Math.hypot(zb - za, yb - ya);
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, len, 12), MAT.woodDark);
      r.position.set(RX, (ya + yb) / 2, (za + zb) / 2); r.rotation.x = Math.atan2(zb - za, yb - ya); r.castShadow = true; g.add(r);
    }
    for (const [z, top, base] of [[0.02, 0.9, 0], [0.86, 1.41, 0.51], [1.75, 1.41, 0.51]]) g.add(box(0.035, top - base, 0.035, MAT.woodDark, RX, (top + base) / 2, z));
  } else if (kind === 'step') {
    g.add(box(0.9, 0.18, 0.42, MAT.wood, 0, 0.09, 0.42));
  } else if (kind === 'mat') {
    const m = box(0.62, 0.012, 1.9, MAT.mat, P.root.x, 0.006, (P.head.z + P.lFoot.z) / 2); m.castShadow = false; g.add(m);
  } else if (kind === 'mat-side') {
    // mat dwars, voor oefeningen op de zij (lichaam langs de x-as)
    const m = box(1.9, 0.012, 0.62, MAT.mat, (P.head.x + P.lFoot.x) / 2, 0.006, P.root.z); m.castShadow = false; g.add(m);
  } else if (kind === 'line') {
    const m = box(0.05, 0.004, 3, MAT.tape, 0, 0.002, 0.3); m.castShadow = false; g.add(m);
  }
  return g;
}
function bottleFor(hand) {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.2, 20), MAT.bottle); g.add(b);
  const c = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.03, 12), MAT.cap); c.position.y = 0.115; g.add(c);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  // in de handpalm, haaks op de vingers
  const f = hand.children.find(o => /Finger2$/.test(o.name)) || hand.children[0];
  const dir = f.position.clone(); const len = dir.length();
  g.position.copy(dir.clone().multiplyScalar(0.75));
  g.quaternion.setFromUnitVectors(new V(0, 1, 0), new V(0, 0, 1));
  g.scale.setScalar(1 / hand.getWorldScale(new V()).x);
  void len;
  return g;
}

/* ---------- speler ---------- */
export async function createPlayer(el, opts = {}) {
  const base = opts.base || './';  // relatief aan dit bestand
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: !!opts.capture });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  el.prepend(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#e9e4dc');
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(renderer), 0.04).texture;
  scene.add(new THREE.HemisphereLight('#fffaf2', '#a89a86', 0.55));
  const sun = new THREE.DirectionalLight('#fff1dc', 2.4); sun.position.set(2.2, 4.2, 3.0); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -2.5, right: 2.5, top: 2.5, bottom: -1.5, near: 1, far: 12 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; scene.add(sun);
  const fill = new THREE.DirectionalLight('#dce8ff', 0.5); fill.position.set(-3, 2, 1.5); scene.add(fill);
  buildRoom(scene);
  const camera = new THREE.PerspectiveCamera(32, 4 / 3, 0.1, 50);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.enablePan = false; controls.minDistance = 1.8; controls.maxDistance = 7;
  controls.minPolarAngle = 0.3; controls.maxPolarAngle = 1.55;

  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const loadGLB = async name => { const { default: b64 } = await import(new URL(base + name + '.js', import.meta.url).href); return loader.parseAsync(Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer, ''); };
  const figs = {}, anims = {};
  async function figure(kind) {
    if (figs[kind]) return figs[kind];
    const g = await loadGLB('rb-' + kind), model = g.scene;
    model.traverse(o => {
      if (!o.isMesh) return;
      o.castShadow = o.receiveShadow = true; o.frustumCulled = false;
      for (const m of [].concat(o.material)) {
        if (m.map) m.map.anisotropy = 8;
        m.envMapIntensity = 0.7;
        if (/head|body/.test(m.name)) m.roughness = 0.58;
        if (m.alphaTest) { m.alphaTest = 0.08; m.side = THREE.FrontSide; }
      }
    });
    const space = new THREE.Group(); space.add(model); scene.add(space); space.visible = false;
    const f = { kind, model, space, rig: makeRig(model), mixer: new THREE.AnimationMixer(model), clips: {}, props: {} };
    f.rest = []; model.traverse(x => { if (x.isBone) f.rest.push([x, x.quaternion.clone(), x.position.clone()]); });
    f.bottles = ['L_Hand', 'R_Hand'].map(n => { const h = model.getObjectByName('Bip01_' + n), b = bottleFor(h); h.add(b); b.visible = false; return b; });
    return (figs[kind] = f);
  }
  // clips één voor één bouwen: het bouwen gebruikt het skelet zelf
  let buildQueue = Promise.resolve();
  function clipFor(f, id) {
    if (f.clips[id]) return Promise.resolve(f.clips[id]);
    const job = buildQueue.then(() => clipForNow(f, id)); buildQueue = job.catch(() => {}); return job;
  }
  async function clipForNow(f, id) {
    if (f.clips[id]) return f.clips[id];
    // bouw de clip in de eigen ruimte van het figuur (zonder draaiing)
    const rot = f.space.rotation.y, pos = f.space.position.clone();
    const src = CMU[id] ? 'cmu-' + id : (!EX3D[id] || CMU[id]) && MIXAMO[id] ? MIXAMO[id].anim : null;
    if (src && !anims[src]) anims[src] = await loadGLB('anim-' + src);
    f.space.rotation.y = 0; f.space.position.set(0, 0, 0);
    f.mixer.stopAllAction(); f.rest.forEach(([x, q, p]) => { x.quaternion.copy(q); x.position.copy(p); }); f.space.updateMatrixWorld(true);
    try { return (f.clips[id] = await buildClip(f, id)); }
    finally { f.space.rotation.y = rot; f.space.position.copy(pos); f.space.updateMatrixWorld(true); }
  }
  // zet de voeten op de vloer: laagste punt van voeten over de hele clip naar y = 0
  function groundClip(f, clip) {
    const mx = new THREE.AnimationMixer(f.model), act = mx.clipAction(clip); act.play();
    const pts = ['L_Toe0', 'R_Toe0', 'L_Foot', 'R_Foot'].map(n => f.model.getObjectByName('Bip01_' + n));
    const marg = [0.015, 0.015, 0.075, 0.075]; let min = Infinity; const v = new V();
    for (let i = 0; i <= 40; i++) { act.time = clip.duration * i / 40; mx.update(0); f.model.updateMatrixWorld(true); pts.forEach((b, k) => { b.getWorldPosition(v); min = Math.min(min, v.y - marg[k]); }); }
    act.stop(); mx.uncacheRoot(f.model);
    const tr = clip.tracks.find(t => /Pelvis\.position$/.test(t.name)), root = f.model.getObjectByName('Bip01_Pelvis');
    const dl = root.parent.worldToLocal(new V(0, 0, 0)).sub(root.parent.worldToLocal(new V(0, -min, 0)));
    for (let i = 0; i < tr.values.length; i += 3) { tr.values[i] -= dl.x; tr.values[i + 1] -= dl.y; tr.values[i + 2] -= dl.z; }
    f.rig.bones && f.model.updateMatrixWorld(true);
  }
  // zet gekozen gewrichten in een opname vast op een eigen houding (pose3d-hoeken)
  function fixJoints(f, clip, fix) {
    const keys = Object.keys(fix).filter(k => k !== 'sym');
    for (const k in fix.sym || {}) keys.push('l' + k, 'r' + k);
    applyPose(f.rig, pose(fix), 0, false);
    for (const k of keys) {
      const b = f.rig.bones[k], name = b.name + '.quaternion', q = b.quaternion.toArray();
      let tr = clip.tracks.find(t => t.name === name);
      if (!tr) { tr = new THREE.QuaternionKeyframeTrack(name, [0, clip.duration], [...q, ...q]); clip.tracks.push(tr); }
      for (let i = 0; i < tr.values.length; i += 4) tr.values.set ? tr.values.set(q, i) : q.forEach((v, j) => tr.values[i + j] = v);
    }
    f.rest.forEach(([x, q, p]) => { x.quaternion.copy(q); x.position.copy(p); }); f.space.updateMatrixWorld(true);
  }
  // vingers krommen tot een vuist (constante sporen)
  function makeFists(f, clip, ang = 1.3) {
    f.model.traverse(b => {
      const m = b.isBone && b.name.match(/^Bip01_([LR])_Finger[1-4]\d?$/); if (!m) return;
      const r = f.rest.find(e => e[0] === b); if (!r) return;
      const q = r[1].clone().multiply(new Q().setFromAxisAngle(new V(0, 0, 1), ang)).toArray();
      clip.tracks = clip.tracks.filter(t => t.name !== b.name + '.quaternion');
      clip.tracks.push(new THREE.QuaternionKeyframeTrack(b.name + '.quaternion', [0, clip.duration], [...q, ...q]));
    });
  }
  // maak de beweging van gekozen gewrichten kleiner (0 = stil in rust, 1 = ongewijzigd), beide kanten
  function dampJoints(f, clip, damp) {
    for (const n in damp) for (const sd of f.model.getObjectByName('Bip01_' + n) ? [''] : ['L_', 'R_']) {
      const b = f.model.getObjectByName('Bip01_' + sd + n), tr = b && clip.tracks.find(t => t.name === b.name + '.quaternion'); if (!tr) continue;
      const r = f.rest.find(e => e[0] === b)[1];
      for (let i = 0; i < tr.values.length; i += 4) r.clone().slerp(new Q().fromArray(tr.values, i), damp[n]).toArray(tr.values, i);
    }
  }
  // haal de draaiing om de verticale as uit het bekken: de opname loopt dan recht vooruit
  function removeYaw(f, clip) {
    const root = f.rig.bones.root, tr = clip.tracks.find(t => t.name === root.name + '.quaternion'); if (!tr) return;
    const up = new V(0, 1, 0).applyQuaternion(root.parent.getWorldQuaternion(new Q()).invert()).normalize();
    const twist = q => { const p = new V(q.x, q.y, q.z), d = p.dot(up); return new Q(up.x * d, up.y * d, up.z * d, q.w).normalize(); };
    const v = tr.values, q0 = twist(new Q().fromArray(v, 0));
    for (let i = 0; i < v.length; i += 4) {
      const q = new Q().fromArray(v, i), tw = twist(q);
      q0.clone().multiply(tw.invert()).multiply(q).toArray(v, i);
    }
  }
  async function buildClip(f, id) {
    let clip;
    if (EX3D[id] && !CMU[id]) { clip = makeClip(f.rig, EX3D[id], id); if (EX3D[id].bottles) makeFists(f, clip, 1.05); }
    else if (MIXAMO[id]) {
      const m = MIXAMO[id];
      if (!anims[m.anim]) anims[m.anim] = await loadGLB('anim-' + m.anim);
      const a = anims[m.anim];
      clip = retarget(f.model, SkeletonUtils.clone(a.scene), a.animations[0], { type: 'mixamo', inPlace: m.inPlace });
    } else if (CMU[id]) {
      const m = CMU[id], key = 'cmu-' + id;
      if (!anims[key]) anims[key] = await loadGLB('anim-' + key);
      const a = anims[key];
      clip = retarget(f.model, SkeletonUtils.clone(a.scene), a.animations[0], { type: 'cmu', inPlace: m.inPlace, faceFront: m.faceFront !== false, yaw: m.yaw });
      if (m.fix) fixJoints(f, clip, m.fix);
      if (m.fist) makeFists(f, clip);
      if (m.noYaw) removeYaw(f, clip);
      if (m.damp) dampJoints(f, clip, m.damp);
      groundClip(f, clip);
    } else return null;
    return clip;
  }
  const info = id => CMU[id] || MIXAMO[id] || EX3D[id] || {};
  const VIEWS = { side: [0.15, 1.05, 3.9], front: [3.9, 1.05, 0.15], quarter: [2.7, 1.25, 2.9], high: [3.3, 2.3, 0.6] };
  let cur = null, curId = null, kind = opts.figure || 'man', speed = 1, paused = false, view = null, target = new V(0, 0.8, 0);
  function placeCamera(v) {
    const p = VIEWS[v] || VIEWS.side, z = (curId && info(curId).zoom) || 1;
    camera.position.set(p[0] * z + target.x, 0.8 + (p[1] - 0.8) * z, p[2] * z + target.z); controls.target.copy(target); controls.update();
  }
  async function show(id, k = kind) {
    const f = await figure(k), clip = await clipFor(f, id);
    if (!clip) return false;
    const t = cur && cur.action ? cur.action.time : 0;
    if (cur) { cur.f.space.visible = false; cur.f.mixer.stopAllAction(); if (cur.props) cur.f.space.remove(cur.props); }
    kind = k; curId = id;
    const d = info(id);
    // zij-aanzicht: figuur kijkt naar rechts in beeld
    f.space.rotation.y = Math.PI / 2; f.space.position.set(0, 0, 0.1);
    f.space.visible = true;
    const action = f.mixer.clipAction(clip); action.setLoop(d.pingpong ? THREE.LoopPingPong : THREE.LoopRepeat); action.reset().play();
    // rekwisieten plaatsen op de houding aan het begin
    action.time = (d.propPhase || 0) * clip.duration; f.mixer.update(0); f.space.updateMatrixWorld(true);
    const B = n => f.space.worldToLocal(f.model.getObjectByName('Bip01_' + n).getWorldPosition(new V()));
    const P = { lHand: B('L_Hand'), rHand: B('R_Hand'), root: B('Pelvis'), head: B('Head'), lFoot: B('L_Foot') };
    const props = new THREE.Group(); for (const p of d.props || []) props.add(makeProps(p, P));
    f.space.add(props);
    f.bottles.forEach(b => { b.visible = !!d.bottles; });
    // midden van de beweging in beeld
    const c = new V(); let n = 0;
    for (let i = 0; i < 6; i++) { action.time = clip.duration * i / 6; f.mixer.update(0); c.add(f.model.getObjectByName('Bip01_Spine1').getWorldPosition(new V())); n++; }
    c.divideScalar(n); target.set(c.x, Math.max(0.55, Math.min(1.0, c.y)), c.z);
    action.time = id === (cur && cur.id) ? t : 0; f.mixer.update(0);
    cur = { f, action, clip, props, id };
    placeCamera(view || d.view || 'side');
    return true;
  }
  function resize() {
    const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = camera.aspect < 1 ? 44 : 32; camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize); ro.observe(el); resize();
  let last = performance.now(), raf = 0, asleep = false;
  // flessen rechtop houden (dop naar boven) bij oefeningen met bottleUp
  const qh = new THREE.Quaternion();
  function upright() {
    if (!cur || !info(cur.id).bottleUp) return;
    cur.f.model.updateMatrixWorld(true);
    for (const b of cur.f.bottles) { b.parent.getWorldQuaternion(qh); b.quaternion.copy(qh.invert()); }
  }
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (!asleep) {
      if (cur && !paused) cur.f.mixer.update(dt * speed);
      upright(); controls.update(); renderer.render(scene, camera);
    }
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  return {
    show,
    has: id => !!(EX3D[id] || MIXAMO[id] || CMU[id]),
    setFigure: k => curId ? show(curId, k) : (kind = k),
    setView: v => { view = v; placeCamera(v); },
    setSpeed: s => { speed = s; },
    pause: v => { paused = v; },
    sleep: v => { asleep = !!v; if (!v) resize(); },
    phase: p => { if (cur) { cur.action.time = p * cur.clip.duration; cur.f.mixer.update(0); upright(); } },
    progress: () => cur ? (cur.action.time % cur.clip.duration) / cur.clip.duration : 0,
    render: () => { upright(); renderer.render(scene, camera); },
    canvas: renderer.domElement,
    dispose: () => { cancelAnimationFrame(raf); ro.disconnect(); renderer.dispose(); renderer.domElement.remove(); }
  };
}

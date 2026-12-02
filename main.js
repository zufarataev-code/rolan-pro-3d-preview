// Rolan Pro — Smart Glass Showroom prototype (Three.js r170, no build step)
// Assets: Poly Haven (CC0) — HDRIs umhlanga_sunrise / lakeside_night, textures oak_wood_planks,
// beige_wall_001/002, rough_linen, models potted_plant_02 / ceramic_vase_01 / wooden_bowl_01.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// ---------- config / device tier ----------
const Q = new URLSearchParams(location.search);
const isMobile = matchMedia('(pointer:coarse)').matches || Math.min(innerWidth, innerHeight) < 600;
const TIER = Q.get('tier') || (isMobile ? 'mobile' : 'desktop');      // ?tier=desktop|mobile
const HI = TIER === 'desktop';
const ROOM = { w: 7.2, d: 5.4, h: 3.0 };                                // matches prompt v2 room
const WIN_Z = -ROOM.d / 2;                                              // window wall plane
const PANES = 4, PANE_X0 = -2.95, PANE_X1 = 3.0, PANE_TOP = 2.68;
const SUN_GLOW_X = 2.1, SUN_GLOW_Y = 1.75;                              // where the sun sits behind the glass (m)
const ENV_YAW = 1.94;                                                   // rotates HDRI so the sun sits behind the right panes
const T_FROST = 0.8, T_CLEAR = 0.6, LAG = 0.06;                         // PDLC timing (s)

// ---------- renderer ----------
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !HI, powerPreference: 'high-performance', preserveDrawingBuffer: Q.has('shot') });
renderer.setPixelRatio(Math.min(devicePixelRatio, HI ? 2 : 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.9;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
RectAreaLightUniformsLib.init();

const scene = new THREE.Scene();
scene.backgroundRotation.set(0, ENV_YAW, 0);
scene.environmentRotation.set(0, ENV_YAW, 0);

const camera = new THREE.PerspectiveCamera(isMobile && innerWidth < innerHeight ? 64 : 50, innerWidth / innerHeight, 0.05, 400);

// ---------- loading ----------
const manager = new THREE.LoadingManager();
const pfill = document.getElementById('pfill'), ptext = document.getElementById('ptext');
manager.onProgress = (_u, l, t) => { const p = Math.round(l / t * 100); pfill.style.width = p + '%'; ptext.textContent = `Loading showroom… ${p}%`; };
const texL = new THREE.TextureLoader(manager), hdrL = new RGBELoader(manager), gltfL = new GLTFLoader(manager);
const maxAniso = renderer.capabilities.getMaxAnisotropy();

function pbr(name, res, repeat = [1, 1], { srgbDiff = true, diffFile } = {}) {
  const base = `assets/tex/${name}`;
  const set = (t, srgb) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = maxAniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const map = set(texL.load(diffFile ? `assets/tex/${diffFile}` : `${base}_diff_${res}.jpg`), srgbDiff);
  const normalMap = set(texL.load(`${base}_nor_${res}.jpg`));
  const arm = set(texL.load(`${base}_arm_${res}.jpg`));            // R=AO G=rough B=metal
  return { map, normalMap, roughnessMap: arm, aoMap: arm, metalnessMap: arm };
}

// ---------- materials ----------
const M = {};
M.floor = new THREE.MeshPhysicalMaterial({ ...pbr('oak_wood_planks', '2k', [2.2, 2.2]), metalness: 1, roughness: 0.85, color: 0xf2e6d6, clearcoat: 0.18, clearcoatRoughness: 0.32, aoMapIntensity: 0.8 });
M.wall = new THREE.MeshStandardMaterial({ ...pbr('beige_wall_002', '2k', [2.4, 1.1]), metalness: 1, color: 0xf1e7da, normalScale: new THREE.Vector2(0.9, 0.9) });
M.wallSide = M.wall.clone(); M.wallSide.map = M.wall.map.clone(); // shares images
M.ceiling = new THREE.MeshStandardMaterial({ ...pbr('beige_wall_001', '1k', [3, 2.4]), metalness: 1, color: 0xf6f1ea });
M.stone = new THREE.MeshStandardMaterial({ ...pbr('patterned_clay_plaster', '1k', [1, 1]), metalness: 1, color: 0xf3e9dc, normalScale: new THREE.Vector2(0.5, 0.5) });
M.deck = new THREE.MeshStandardMaterial({ ...pbr('beige_wall_002', '2k', [4, 2]), metalness: 1, color: 0xd9cdbb });
M.walnut = new THREE.MeshPhysicalMaterial({ ...pbr('oak_wood_planks', '2k', [1.5, 0.3]), metalness: 1, color: 0x6b4b36, clearcoat: 0.1 });
M.linen = new THREE.MeshPhysicalMaterial({ ...pbr('rough_linen', '1k', [1.6, 1.6], { diffFile: 'linen_oat_diff_1k.jpg' }), metalness: 1, sheen: 0.7, sheenRoughness: 0.75, sheenColor: new THREE.Color(0xfff4e6), color: 0xf3e6d2, normalScale: new THREE.Vector2(0.7, 0.7) });
M.rug = new THREE.MeshPhysicalMaterial({ ...pbr('rough_linen', '1k', [5, 4], { diffFile: 'linen_sand_diff_1k.jpg' }), metalness: 1, sheen: 1, sheenRoughness: 0.9, sheenColor: new THREE.Color(0xd8c8b0), normalScale: new THREE.Vector2(1.4, 1.4) });
M.frame = new THREE.MeshStandardMaterial({ color: 0x141515, roughness: 0.55, metalness: 0.6 });     // black anodised aluminium
M.plinth = new THREE.MeshStandardMaterial({ color: 0x2a2621, roughness: 0.7 });
M.downlight = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xffd7a8, emissiveIntensity: 0, roughness: 0.4 });

// ---------- helpers ----------
const add = (geo, mat, x, y, z, { cast = true, receive = true, parent = scene } = {}) => {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = receive; parent.add(m); return m;
};
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const rbox = (w, h, d, r = 0.05, s = 4) => new RoundedBoxGeometry(w, h, d, s, r);
// world-scale UVs so textures don't stretch on boxes
function worldUV(geo, scale = 1) {
  geo.computeBoundingBox(); const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u, v; if (ax >= ay && ax >= az) { u = p.getZ(i); v = p.getY(i); } else if (ay >= az) { u = p.getX(i); v = p.getZ(i); } else { u = p.getX(i); v = p.getY(i); }
    uv.setXY(i, u * scale, v * scale);
  } uv.needsUpdate = true; return geo;
}

// ---------- room shell ----------
const floor = add(new THREE.PlaneGeometry(ROOM.w, ROOM.d), M.floor, 0, 0, 0, { cast: false });
floor.rotation.x = -Math.PI / 2;
const ceil = add(new THREE.PlaneGeometry(ROOM.w, ROOM.d), M.ceiling, 0, ROOM.h, 0, { cast: true });
ceil.rotation.x = Math.PI / 2;
// side + back walls (boxes so they cast proper shadows)
const wallT = 0.25;
add(worldUV(box(wallT, ROOM.h, ROOM.d + 0.6), 0.42), M.wall, -ROOM.w / 2 - wallT / 2, ROOM.h / 2, 0);
add(worldUV(box(wallT, ROOM.h, ROOM.d + 0.6), 0.42), M.wall, ROOM.w / 2 + wallT / 2, ROOM.h / 2, 0);
add(worldUV(box(ROOM.w, ROOM.h, wallT), 0.42), M.wall, 0, ROOM.h / 2, ROOM.d / 2 + wallT / 2);
// stone piers either side of the glass
add(worldUV(box(PANE_X0 + ROOM.w / 2, ROOM.h, 0.4), 0.42), M.wall, (-ROOM.w / 2 + PANE_X0) / 2, ROOM.h / 2, WIN_Z - 0.1);
add(worldUV(box(ROOM.w / 2 - PANE_X1, ROOM.h, 0.4), 0.42), M.wall, (ROOM.w / 2 + PANE_X1) / 2, ROOM.h / 2, WIN_Z - 0.1);
// dark walnut soffit + header above the glass (as in hero)
add(worldUV(box(ROOM.w, ROOM.h - PANE_TOP, 0.5), 0.6), M.walnut, 0, (ROOM.h + PANE_TOP) / 2, WIN_Z - 0.1);
add(worldUV(box(ROOM.w, 0.16, 1.15), 0.6), M.walnut, 0, ROOM.h - 0.08, WIN_Z + 0.55);
// exterior deck + roof overhang
const deck = add(worldUV(box(16, 0.2, 7), 0.35), M.deck, 0, -0.1, WIN_Z - 3.6, { cast: false });
add(box(16, 0.3, 1.6), M.walnut, 0, ROOM.h + 0.05, WIN_Z - 0.9, { cast: true, receive: true });
// stone ledge along left pier with vase (hero detail)
add(worldUV(rbox(0.5, 0.42, 2.0, 0.02), 1.2), M.stone, -ROOM.w / 2 + 0.25, 0.21, WIN_Z + 1.25);

// ---------- window frames ----------
const paneW = (PANE_X1 - PANE_X0) / PANES;
for (let i = 0; i <= PANES; i++) add(box(0.05, PANE_TOP, 0.12), M.frame, PANE_X0 + i * paneW, PANE_TOP / 2, WIN_Z);
add(box(PANE_X1 - PANE_X0, 0.05, 0.12), M.frame, (PANE_X0 + PANE_X1) / 2, PANE_TOP - 0.025, WIN_Z);
add(box(PANE_X1 - PANE_X0, 0.03, 0.12), M.frame, (PANE_X0 + PANE_X1) / 2, 0.015, WIN_Z);

// ---------- PDLC glass panes ----------
const panes = [];
for (let i = 0; i < PANES; i++) {
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, metalness: 0, roughness: 0.03, transmission: 1, thickness: 0.012, ior: 1.5,
    specularIntensity: 1, emissive: new THREE.Color(0xffe9d2), emissiveIntensity: 0, side: THREE.FrontSide,
  });
  const w = paneW - 0.05;
  // backlight glow map: a frosted pane scatters the low sun, so it is brightest nearest the sun's position
  { const cv = document.createElement('canvas'); cv.width = 64; cv.height = 128; const g = cv.getContext('2d');
    const cx = (SUN_GLOW_X - (PANE_X0 + paneW * i)) / paneW * 64, cy = (1 - SUN_GLOW_Y / PANE_TOP) * 128;
    const rg = g.createRadialGradient(cx, cy, 0, cx, cy, 260); rg.addColorStop(0, '#ffffff'); rg.addColorStop(0.35, '#f3ece4'); rg.addColorStop(1, '#a9a49e');
    g.fillStyle = rg; g.fillRect(0, 0, 64, 128); const lg = g.createLinearGradient(0, 0, 0, 128); lg.addColorStop(0, 'rgba(0,0,0,0)'); lg.addColorStop(1, 'rgba(0,0,0,0.18)'); g.fillStyle = lg; g.fillRect(0, 0, 64, 128);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; mat.emissiveMap = t; }
  const mesh = add(box(w, PANE_TOP - 0.06, 0.016), mat, PANE_X0 + paneW * (i + 0.5), (PANE_TOP - 0.03) / 2 + 0.0, WIN_Z, { cast: true, receive: false });
  // frosted film blocks direct sun proportionally (stochastic alpha-hashed shadow)
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaHash: true, opacity: 0 });
  // r170 depth shader ignores opacity for RGBA packing -> inject it before the alpha-hash test
  depth.userData.film = { value: 0 };
  depth.onBeforeCompile = (sh) => { sh.uniforms.uFilm = depth.userData.film; sh.fragmentShader = 'uniform float uFilm;\n' + sh.fragmentShader.replace('#include <alphahash_fragment>', 'diffuseColor.a = uFilm;\n#include <alphahash_fragment>'); };
  mesh.customDepthMaterial = depth; if (Q.has('dbgNoGlassShadow')) mesh.castShadow = false;
  mesh.userData.pane = i;
  // diffuse "glow" light: a frosted pane becomes a large soft emitter (sky + scattered sun)
  const rect = new THREE.RectAreaLight(0xfff0dc, 0, w, PANE_TOP - 0.1);
  rect.position.set(mesh.position.x, mesh.position.y, WIN_Z + 0.03); rect.lookAt(mesh.position.x, mesh.position.y, 0);
  scene.add(rect);
  panes.push({ mesh, mat, depth, rect, f: 0, from: 0, to: 0, t0: 0, dur: 1 });
}

// ---------- furniture ----------
function buildSofa() {
  const g = new THREE.Group();
  const L = 3.0, D = 1.02, seatH = 0.44;
  add(box(L - 0.12, 0.08, D - 0.12), M.plinth, 0, 0.04, 0, { parent: g });
  add(worldUV(rbox(L, 0.24, D, 0.05), 1.5), M.linen, 0, 0.2, 0, { parent: g });                 // base
  const seats = 3, sw = (L - 0.28) / seats;
  for (let i = 0; i < seats; i++) {                                                               // seat cushions
    const c = add(worldUV(rbox(sw - 0.015, 0.16, D - 0.26, 0.07, 5), 1.5), M.linen, -L / 2 + 0.14 + sw * (i + 0.5), seatH - 0.06, -0.1, { parent: g });
    c.scale.y = 1 + (i === 1 ? 0.02 : 0);
    const b = add(worldUV(rbox(sw - 0.03, 0.46, 0.22, 0.09, 5), 1.5), M.linen, c.position.x, seatH + 0.2, D / 2 - 0.2, { parent: g });
    b.rotation.x = -0.16;
  }
  add(worldUV(rbox(0.16, 0.7 - 0.08, D, 0.06), 1.5), M.linen, -L / 2 + 0.08, 0.39, 0, { parent: g });   // arms
  add(worldUV(rbox(0.16, 0.7 - 0.08, D, 0.06), 1.5), M.linen, L / 2 - 0.08, 0.39, 0, { parent: g });
  add(worldUV(rbox(L, 0.62, 0.16, 0.06), 1.5), M.linen, 0, 0.39, D / 2 - 0.08, { parent: g });         // back
  // throw pillows
  const p1 = add(worldUV(rbox(0.46, 0.44, 0.14, 0.07, 5), 2), M.rug, -L / 2 + 0.45, seatH + 0.22, D / 2 - 0.36, { parent: g }); p1.rotation.set(-0.2, 0.15, 0.05);
  const p2 = add(worldUV(rbox(0.44, 0.42, 0.14, 0.07, 5), 2), M.rug, L / 2 - 0.45, seatH + 0.22, D / 2 - 0.36, { parent: g }); p2.rotation.set(-0.2, -0.2, -0.04);
  return g;
}
const sofa = buildSofa(); sofa.position.set(-0.35, 0, 0.55); scene.add(sofa);
// chaise (sectional return toward the window, right side)
const chaise = new THREE.Group();
add(box(0.9, 0.08, 1.3), M.plinth, 0, 0.04, 0, { parent: chaise });
add(worldUV(rbox(1.0, 0.24, 1.4, 0.05), 1.5), M.linen, 0, 0.2, 0, { parent: chaise });
add(worldUV(rbox(0.86, 0.16, 1.3, 0.07, 5), 1.5), M.linen, -0.04, 0.38, 0, { parent: chaise });
add(worldUV(rbox(0.16, 0.62, 1.4, 0.06), 1.5), M.linen, 0.42, 0.39, 0, { parent: chaise });
chaise.position.set(1.3, 0, 0.55 - 1.2); scene.add(chaise);
// rug
add(rbox(3.6, 0.012, 2.6, 0.005, 2), M.rug, -0.1, 0.006, -0.65, { cast: false });
// stone coffee table
add(worldUV(rbox(1.3, 0.36, 0.78, 0.025, 4), 1.2), M.stone, -0.45, 0.19, -1.15);

// ---------- GLTF props ----------
function loadProp(name, { pos, height, tint, rotY = 0 }) {
  gltfL.load(`assets/models/${name}/${name}.gltf`, (g) => {
    const o = g.scene; const bb = new THREE.Box3().setFromObject(o); const s = height / (bb.max.y - bb.min.y);
    o.scale.setScalar(s); o.position.set(pos[0], pos[1] - bb.min.y * s, pos[2]); o.rotation.y = rotY;
    o.traverse((m) => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; if (tint) { m.material = m.material.clone(); m.material.color.set(tint); m.material.roughness = 0.35; } } });
    scene.add(o);
  });
}
loadProp('potted_plant_02', { pos: [3.05, 0, WIN_Z + 0.75], height: 1.15, rotY: 0.6 });
loadProp('ceramic_vase_01', { pos: [-ROOM.w / 2 + 0.25, 0.42, WIN_Z + 0.65], height: 0.52, tint: 0x2a2826 });
loadProp('wooden_bowl_01', { pos: [-0.25, 0.37, -1.12], height: 0.12 });

// ---------- lights ----------
const SUN_AZ = 0.62, SUN_EL = 0.3;
const sunDir = new THREE.Vector3(Math.sin(SUN_AZ) * Math.cos(SUN_EL), Math.sin(SUN_EL), -Math.cos(SUN_AZ) * Math.cos(SUN_EL)); // toward sun
const sun = new THREE.DirectionalLight(0xffc48a, 7);
sun.position.copy(sunDir).multiplyScalar(20); sun.target.position.set(0, 0, 0);
sun.castShadow = true; sun.shadow.mapSize.setScalar(HI ? 4096 : 2048);
Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 50 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; sun.shadow.radius = 3;
scene.add(sun, sun.target);
// recessed downlights (night)
const spots = [];
for (const [x, z] of [[-1.6, 0.6], [1.0, 0.6], [-1.6, -1.2], [1.0, -1.2], [-3.0, -1.6]]) {
  const s = new THREE.SpotLight(0xffd6ae, 0, 9, 0.75, 0.85, 2);
  s.position.set(x, ROOM.h - 0.02, z); s.target.position.set(x, 0, z);
  if (spots.length < (HI ? 2 : 1)) { s.castShadow = true; s.shadow.mapSize.setScalar(1024); s.shadow.bias = -0.0005; }
  scene.add(s, s.target); spots.push(s);
  const disc = add(new THREE.CircleGeometry(0.06, 24), M.downlight, x, ROOM.h - 0.002, z, { cast: false, receive: false }); disc.rotation.x = Math.PI / 2;
}
// warm LED cove washing the walnut soffit (night)
const cove = new THREE.RectAreaLight(0xffc694, 0, ROOM.w - 0.4, 0.25);
cove.position.set(0, ROOM.h - 0.2, WIN_Z + 1.2); cove.lookAt(0, ROOM.h - 0.2, WIN_Z); scene.add(cove);

// ---------- environment ----------
const pmrem = new THREE.PMREMGenerator(renderer);
const env = {};
hdrL.load('assets/hdri/umhlanga_sunrise_1k.hdr', (t) => { env.dayEnv = pmrem.fromEquirectangular(t).texture; t.dispose(); });
hdrL.load('assets/hdri/lakeside_night_1k.hdr', (t) => { env.nightEnv = pmrem.fromEquirectangular(t).texture; t.dispose(); });
const plateRes = '3k';
const loadPlate = (f, k) => texL.load(`assets/hdri/${f}_plate_${plateRes}.jpg`, (t) => { t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; env[k] = t; });
loadPlate('umhlanga', 'dayPlate'); loadPlate('lakeside_night', 'nightPlate');

// ---------- post ----------
const rt = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: HI ? 4 : 0 });
const composer = new EffectComposer(renderer, rt);
composer.setPixelRatio(renderer.getPixelRatio());
composer.addPass(new RenderPass(scene, camera));
let gtao = null;
if (HI) {
  gtao = new GTAOPass(scene, camera, innerWidth, innerHeight);
  gtao.output = GTAOPass.OUTPUT.Default; gtao.blendIntensity = 0.85;
  gtao.updateGtaoMaterial({ radius: 0.5, distanceExponent: 1.5, thickness: 1.5, scale: 1.0, samples: 16 });
  gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
  composer.addPass(gtao);
}
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.22, 0.6, 0.92);
composer.addPass(bloom);
composer.addPass(new OutputPass());

// ---------- controls + intro ----------
const controls = new OrbitControls(camera, canvas);
controls.target.set(0.1, 1.2, -1.6);
controls.enableDamping = true; controls.dampingFactor = 0.07; controls.enablePan = false;
controls.minDistance = 2.2; controls.maxDistance = 3.95;
controls.minPolarAngle = 1.22; controls.maxPolarAngle = 1.72;
controls.minAzimuthAngle = -0.55; controls.maxAzimuthAngle = 0.55;
controls.rotateSpeed = 0.5; controls.zoomSpeed = 0.6; controls.enabled = false;
const CAM_END = new THREE.Vector3(0.5, 1.62, 2.3), CAM_START = new THREE.Vector3(1.5, 2.15, 2.35);
const TGT_START = new THREE.Vector3(0.7, 1.55, -1.0);
camera.position.copy(Q.has('shot') ? CAM_END : CAM_START);
camera.lookAt(controls.target);

// ---------- state ----------
const clock = new THREE.Clock();
let night = 0, nightFrom = 0, nightTo = 0, nightT0 = -9, introT0 = -1, frames = 0;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const lerp = THREE.MathUtils.lerp;

function setPane(i, on, delay = 0) {
  const p = panes[i]; const now = clock.getElapsedTime();
  p.from = p.f; p.to = on ? 1 : 0; p.t0 = now + LAG + delay; p.dur = (on ? T_FROST : T_CLEAR) * Math.abs(p.to - p.from || 1);
  syncUI();
}
function setAll(on) { panes.forEach((_, i) => setPane(i, on, i * 0.035)); }
function setNight(on) { nightFrom = night; nightTo = on ? 1 : 0; nightT0 = clock.getElapsedTime(); syncUI(); }

// ---------- per-frame lighting model ----------
let activePlate = null;
function applyLighting() {
  const n = night;
  // swap plates/env at the darkest point of the transition
  const wantNight = n > 0.5;
  const plate = wantNight ? env.nightPlate : env.dayPlate;
  if (plate && plate !== activePlate) { scene.background = plate; scene.environment = wantNight ? env.nightEnv : env.dayEnv; activePlate = plate; }
  const dip = 1 - Math.sin(Math.PI * Math.min(1, Math.max(0, n))) * 0.85; // fade through dark
  scene.backgroundIntensity = (wantNight ? 0.075 : 1.0) * dip;
  scene.environmentIntensity = lerp(Q.has('dbgEnv') ? +Q.get('dbgEnv') : 0.3, 0.05, n);
  renderer.toneMappingExposure = lerp(0.82, 1.05, n);
  sun.intensity = 9 * (1 - n);
  spots.forEach((s) => (s.intensity = 22 * n));
  M.downlight.emissiveIntensity = 6 * n;
  cove.intensity = 5 * n;
  let fsum = 0;
  for (const p of panes) {
    const f = p.f; fsum += f;
    p.mat.roughness = 0.03 + 0.6 * f;
    p.mat.transmission = 1 - 0.28 * f;
    p.mat.thickness = 0.012 + 0.06 * f;
    p.mat.emissiveIntensity = f * lerp(0.62, 0.035, n);
    p.mat.color.setScalar(lerp(1, 0.96, f));
    p.depth.userData.film.value = f * 0.93;
    p.rect.intensity = lerp(2.0, 0.15, n) + f * lerp(2.6, 0.0, n);
    p.rect.color.setRGB(1, lerp(0.92, 0.95, f), lerp(0.8, 0.9, f));
  }
  sun.shadow.radius = 3 + 6 * (fsum / panes.length);
}

// ---------- UI ----------
const $ = (id) => document.getElementById(id);
const row = $('panelRow');
panes.forEach((_, i) => { const b = document.createElement('button'); b.innerHTML = `${i + 1}<i></i>`; b.setAttribute('aria-label', `Panel ${i + 1} privacy`); b.onclick = () => setPane(i, panes[i].to < 0.5); row.appendChild(b); });
function syncUI() {
  const on = panes.filter((p) => p.to > 0.5).length;
  $('privacy').setAttribute('aria-checked', on === PANES ? 'true' : 'false');
  $('swState').textContent = on === 0 ? 'OFF' : on === PANES ? 'ON' : `${on}/${PANES}`;
  $('swSub').textContent = on === 0 ? 'Glass is clear' : on === PANES ? 'Frosted — full privacy' : 'Mixed panels';
  [...row.children].forEach((b, i) => b.setAttribute('aria-pressed', panes[i].to > 0.5));
  $('dayBtn').setAttribute('aria-pressed', nightTo < 0.5); $('nightBtn').setAttribute('aria-pressed', nightTo > 0.5);
}
$('privacy').onclick = () => setAll(!panes.every((p) => p.to > 0.5));
$('dayBtn').onclick = () => setNight(false);
$('nightBtn').onclick = () => setNight(true);
let toastT; $('cta').onclick = () => { const t = $('toast'); t.textContent = 'Instant price calculator — coming in the next stage (prototype).'; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600); };
addEventListener('keydown', (e) => { if (e.key === 'p') $('privacy').click(); if (e.key === 'n') setNight(nightTo < 0.5); if (/^[1-4]$/.test(e.key)) setPane(+e.key - 1, panes[+e.key - 1].to < 0.5); });
// tap a pane in 3D to toggle it
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(); let down = null;
canvas.addEventListener('pointerdown', (e) => (down = [e.clientX, e.clientY]));
canvas.addEventListener('pointerup', (e) => {
  if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
  ptr.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ptr, camera);
  const hit = ray.intersectObjects(panes.map((p) => p.mesh))[0];
  if (hit) setPane(hit.object.userData.pane, panes[hit.object.userData.pane].to < 0.5);
  $('hint').style.opacity = 0;
});
controls.addEventListener('start', () => ($('hint').style.opacity = 0));
syncUI();

// ---------- resize ----------
function resize() {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
  gtao && gtao.setSize(innerWidth, innerHeight); frames = 0;
}
addEventListener('resize', resize);

// ---------- loop (renders on demand when idle) ----------
let fpsAcc = 0, fpsN = 0;
function tick() {
  const now = clock.getElapsedTime(); const dt = now - (tick.last ?? now); tick.last = now;
  let busy = false;
  for (const p of panes) {
    if (p.f !== p.to) { const k = Math.min(1, Math.max(0, (now - p.t0) / p.dur)); p.f = lerp(p.from, p.to, p.to > p.from ? easeOut(k) : ease(k)); if (k >= 1) p.f = p.to; busy = true; }
  }
  if (night !== nightTo) { const k = Math.min(1, (now - nightT0) / 1.4); night = lerp(nightFrom, nightTo, ease(k)); if (k >= 1) night = nightTo; busy = true; }
  if (introT0 >= 0) {
    const k = Math.min(1, (now - introT0) / 3.2), e = ease(k);
    camera.position.lerpVectors(CAM_START, CAM_END, e);
    const tg = new THREE.Vector3().lerpVectors(TGT_START, controls.target, e); camera.lookAt(tg);
    if (k >= 1) { introT0 = -1; controls.enabled = true; controls.update(); }
    busy = true;
  } else if (controls.enabled && controls.update()) busy = true;
  if (busy || frames < 3) { applyLighting(); composer.render(); frames++; }
  if (busy) frames = 0;
  if (Q.has('fps')) { fpsAcc += dt; fpsN++; if (fpsAcc > 1) { $('fps').textContent = `${Math.round(fpsN / fpsAcc)} fps · ${TIER}`; fpsAcc = fpsN = 0; } }
  requestAnimationFrame(tick);
}

manager.onLoad = () => {
  applyLighting(); composer.render();
  // initial state from URL (used for screenshots): ?privacy=1&night=1&panels=1010
  if (Q.get('night') === '1') { night = nightTo = 1; }
  const pq = Q.get('panels') || (Q.get('privacy') === '1' ? '1111' : null);
  if (pq) panes.forEach((p, i) => { p.f = p.to = p.from = pq[i] === '1' ? 1 : 0; });
  syncUI(); applyLighting();
  $('poster').classList.add('hide');
  if (Q.has('shot')) { controls.enabled = true; controls.update(); } else introT0 = clock.getElapsedTime();
  window.__ready = true;
  requestAnimationFrame(tick);
};
// deterministic frame for capture tooling: __api.pose([f0..f3], night)
const pose = (fs, n = 0) => { panes.forEach((p, i) => (p.f = p.to = p.from = fs[i])); night = nightTo = n; applyLighting(); composer.render(); };
window.__api = { setAll, setPane, setNight, panes, pose };

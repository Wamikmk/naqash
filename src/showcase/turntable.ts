// 3D reveal (M3). Lazy chunk: only this file imports Three.js, so the paint toy stays small.
// The painted piece is rendered flat (same scene graph renderer) and wrapped onto a simple model.
// Varnish becomes a clear coat, polish makes it crisp; gold and silver paint read as metal.

import {
  NeutralToneMapping,
  BoxGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DataTexture,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  LatheGeometry,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PMREMGenerator,
  RepeatWrapping,
  RGBAFormat,
  Scene,
  SphereGeometry,
  Shape,
  SRGBColorSpace,
  DirectionalLight,
  TorusGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Material,
  type Texture,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { Piece } from '../game/types';
import { renderFinished } from '../engine/finish';
import { surfaceFor } from '../engine/surfaces';
import { pigmentCss } from '../content/pigments';
import { GOLD_CSS } from '../motifs/draw';

export interface Turntable {
  dispose(): void;
}

export interface TurntableOptions {
  reducedMotion: boolean;
  onReady?: () => void;
}

const TEX_H = 1024;
const VASE_REPEAT = 3; // the painted band panel repeats this many times round the vase

export function webglAvailable(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

export function mountTurntable(host: HTMLElement, piece: Piece, opts: TurntableOptions): Turntable {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);
  host.appendChild(renderer.domElement);
  renderer.domElement.classList.add('turntable-canvas');
  renderer.domElement.style.touchAction = 'pan-y';

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env;
  scene.environmentIntensity = 0.75;
  const key = new DirectionalLight(0xfff1d6, 1.6);
  key.position.set(-2, 3, 3);
  scene.add(key);

  const camera = new PerspectiveCamera(32, 1, 0.1, 50);
  const disposables: { dispose(): void }[] = [renderer, pmrem, env];
  const model = buildModel(piece, disposables);
  const spin = new Group();
  spin.add(model.root);
  scene.add(spin);
  camera.position.copy(model.camera);
  camera.lookAt(0, model.lookY, 0);

  // ---- sizing ----
  const resize = () => {
    const w = Math.max(1, host.clientWidth);
    const h = Math.max(1, host.clientHeight);
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = `${w}px`;
    renderer.domElement.style.height = `${h}px`;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    dirty = true;
  };
  const ro = new ResizeObserver(resize);
  ro.observe(host);

  // ---- turning: auto spin, drag to turn, it eases back to spinning ----
  let angle = model.startAngle;
  let vel = 0;
  let dragging = false;
  let lastX = 0;
  let lastT = 0;
  let idleSince = 0;
  let dirty = true;
  const autoSpeed = opts.reducedMotion ? 0 : 0.45; // rad per second
  const el = renderer.domElement;
  const down = (e: PointerEvent) => {
    dragging = true;
    lastX = e.clientX;
    lastT = performance.now();
    vel = 0;
    el.setPointerCapture?.(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    if (!dragging) return;
    const now = performance.now();
    const dx = e.clientX - lastX;
    const da = (dx / Math.max(200, host.clientWidth)) * Math.PI * 1.4;
    angle += da;
    vel = da / Math.max(1, now - lastT) * 1000;
    lastX = e.clientX;
    lastT = now;
    dirty = true;
  };
  const up = () => {
    if (!dragging) return;
    dragging = false;
    idleSince = performance.now();
  };
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);

  let raf = 0;
  let prev = performance.now();
  let ready = false;
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - prev) / 1000);
    prev = now;
    if (!dragging) {
      // Flick momentum decays; after a pause the gentle spin returns.
      vel *= Math.pow(0.04, dt);
      const back = Math.min(1, Math.max(0, (now - idleSince - 1200) / 1500));
      const speed = vel + autoSpeed * back;
      if (Math.abs(speed) > 1e-4) {
        angle += speed * dt;
        dirty = true;
      }
    }
    if (!dirty) return;
    dirty = false;
    spin.rotation.y = angle;
    renderer.render(scene, camera);
    if (!ready) {
      ready = true;
      opts.onReady?.();
    }
  };
  resize();
  raf = requestAnimationFrame(frame);

  const onVis = () => {
    cancelAnimationFrame(raf);
    if (!document.hidden) {
      prev = performance.now();
      raf = requestAnimationFrame(frame);
    }
  };
  document.addEventListener('visibilitychange', onVis);

  return {
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      scene.traverse((o) => {
        const m = o as Mesh;
        if (m.isMesh) {
          m.geometry.dispose();
          for (const mat of ([] as Material[]).concat(m.material)) mat.dispose();
        }
      });
      for (const d of disposables) d.dispose();
      renderer.forceContextLoss();
      el.remove();
    },
  };
}

// ---------- textures ----------

function paintedCanvas(piece: Piece, h = TEX_H): HTMLCanvasElement {
  const s = surfaceFor(piece.objectType);
  const w = Math.round(h * s.aspect);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  renderFinished(c.getContext('2d')!, piece, { w, h, dpr: 1 }, { gloss: false });
  return c;
}

function canvasTex(c: HTMLCanvasElement, disposables: { dispose(): void }[]): CanvasTexture {
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  disposables.push(t);
  return t;
}

const METALS = [hex(GOLD_CSS), hex(pigmentCss('silver'))];

function hex(css: string): [number, number, number] {
  const n = parseInt(css.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// Gold and silver paint read as metal under the lights. A pixel near a metal pigment (allowing for
// the warm varnish film and its shades) becomes metallic and smoother. Visual only: no game rule
// reads pixels. Three reads metalness from blue and roughness from green.
function metalRoughMap(c: HTMLCanvasElement, piece: Piece, disposables: { dispose(): void }[]): DataTexture {
  const { varnish, polish } = piece.finish;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  const src = ctx.getImageData(0, 0, c.width, c.height).data;
  const out = new Uint8Array(src.length);
  const rough = Math.round(255 * (0.62 - 0.22 * varnish - 0.18 * polish));
  const metalRough = Math.round(255 * (0.42 - 0.12 * varnish - 0.18 * polish));
  // Varnish warms colours: compare against the metals as they look under the film.
  const film = (m: [number, number, number]): [number, number, number] => {
    const k = 0.75 * Math.min(1, varnish);
    const tint = [240, 208, 150];
    return m.map((v, i) => Math.round(v * (1 - k + (k * tint[i]) / 255))) as [number, number, number];
  };
  const targets = METALS.map(film);
  const W = c.width;
  const Hh = c.height;
  for (let i = 0; i < src.length; i += 4) {
    const r = src[i], g = src[i + 1], b = src[i + 2];
    // DataTexture rows run bottom up (flipY is off for data), canvas rows top down.
    const px = (i >> 2) % W;
    const row = Hh - 1 - Math.floor((i >> 2) / W);
    const o = (row * W + px) * 4;
    let metal = 0;
    for (const t of targets) {
      // Same hue family, any lightness: compare chroma direction plus a loose distance.
      const d = Math.abs(r - t[0]) + Math.abs(g - t[1]) + Math.abs(b - t[2]);
      if (d < 70) metal = Math.max(metal, 1 - d / 70);
    }
    const m = metal > 0.35 ? 1 : 0;
    out[o] = 0;
    out[o + 1] = m ? metalRough : rough;
    out[o + 2] = m ? 255 : 0;
    out[o + 3] = 255;
  }
  const t = new DataTexture(out, c.width, c.height, RGBAFormat);
  t.needsUpdate = true;
  disposables.push(t);
  return t;
}

function paintedMaterial(piece: Piece, map: Texture, mr: Texture): MeshPhysicalMaterial {
  const { varnish, polish } = piece.finish;
  return new MeshPhysicalMaterial({
    map,
    metalnessMap: mr,
    roughnessMap: mr,
    metalness: 1,
    roughness: 1,
    clearcoat: Math.min(1, varnish),
    clearcoatRoughness: 0.4 - 0.34 * polish,
  });
}

function plainMaterial(piece: Piece): MeshPhysicalMaterial {
  const { varnish, polish } = piece.finish;
  // The unpainted outside gets the same amber film.
  const col = new Color(pigmentCss(piece.baseColor)).multiply(filmColor(varnish));
  return new MeshPhysicalMaterial({
    color: col,
    roughness: 0.62 - 0.22 * varnish - 0.18 * polish,
    clearcoat: Math.min(1, varnish),
    clearcoatRoughness: 0.4 - 0.34 * polish,
  });
}

// The varnish film as a colour multiplier (sRGB values, like drawVarnish's multiply).
function filmColor(varnish: number): Color {
  const k = 0.75 * Math.min(1, varnish);
  return new Color().setRGB(1 - k + (k * 240) / 255, 1 - k + (k * 208) / 255, 1 - k + (k * 150) / 255, SRGBColorSpace);
}

function goldMaterial(polish: number) {
  return new MeshStandardMaterial({ color: new Color(GOLD_CSS), metalness: 1, roughness: 0.38 - 0.18 * polish });
}

// ---------- models ----------

interface Model {
  root: Group;
  camera: Vector3;
  lookY: number;
  startAngle: number;
}

function buildModel(piece: Piece, disposables: { dispose(): void }[]): Model {
  switch (piece.objectType) {
    case 'boxLid':
      return box(piece, disposables);
    case 'bauble':
      return bauble(piece, disposables);
    case 'vaseBand':
      return vase(piece, disposables);
    case 'kalamdan':
      return penCase(piece, disposables);
    default:
      return plate(piece, disposables);
  }
}

// A plate standing on its foot, leaning back a little, as in a shop window.
function plate(piece: Piece, disposables: { dispose(): void }[]): Model {
  const c = paintedCanvas(piece);
  const face = new Mesh(new CircleGeometry(1, 160), paintedMaterial(piece, canvasTex(c, disposables), metalRoughMap(c, piece, disposables)));
  face.position.z = 0.02;
  const body = plainMaterial(piece);
  const edge = new Mesh(new CylinderGeometry(1, 0.96, 0.05, 160, 1, true), body);
  edge.rotation.x = Math.PI / 2;
  const back = new Mesh(new CircleGeometry(0.96, 96), body);
  back.rotation.y = Math.PI;
  back.position.z = -0.025;
  const foot = new Mesh(new TorusGeometry(0.42, 0.025, 12, 96), body);
  foot.position.z = -0.04;
  const disc = new Group();
  disc.add(face, edge, back, foot);
  disc.rotation.x = -0.22;
  disc.position.y = 1.02;
  const root = new Group();
  root.add(disc);
  return { root, camera: new Vector3(0, 1.25, 4.6), lookY: 1.0, startAngle: -0.5 };
}

// A box with the painted lid on top, sides in the base coat with a gold line at the lid seam.
function box(piece: Piece, disposables: { dispose(): void }[]): Model {
  const s = surfaceFor('boxLid');
  const c = paintedCanvas(piece);
  const top = paintedMaterial(piece, canvasTex(c, disposables), metalRoughMap(c, piece, disposables));
  const sideC = document.createElement('canvas');
  sideC.width = 256;
  sideC.height = 128;
  const sx = sideC.getContext('2d')!;
  sx.fillStyle = pigmentCss(piece.baseColor);
  sx.fillRect(0, 0, 256, 128);
  sx.fillStyle = GOLD_CSS;
  sx.fillRect(0, 34, 256, 5);
  sx.fillRect(0, 118, 256, 4);
  const side = plainMaterial(piece);
  side.map = canvasTex(sideC, disposables);
  side.color = filmColor(piece.finish.varnish);
  const W = 1.6;
  const D = W / s.aspect;
  const H = 0.62;
  // Box faces: +x, -x, +y (top), -y, +z, -z.
  const m = new Mesh(new BoxGeometry(W, H, D), [side, side, top, side, side, side]);
  m.position.y = H / 2;
  const root = new Group();
  root.add(m);
  return { root, camera: new Vector3(0, 2.7, 3.9), lookY: 0.22, startAngle: -0.45 };
}

// A ball: the painted disc wraps both faces (front, and mirrored at the back), meeting in a ring.
function bauble(piece: Piece, disposables: { dispose(): void }[]): Model {
  const c = paintedCanvas(piece);
  const geo = new SphereGeometry(0.85, 128, 96);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) / 0.85;
    const y = pos.getY(i) / 0.85;
    const z = pos.getZ(i) / 0.85;
    // Equidistant from the face centre: the disc's radius follows the angle round the ball, so the
    // rim lands evenly on the sides instead of being smeared (as a flat projection would).
    const ang = Math.acos(Math.min(1, Math.abs(z))); // 0 at the face centre, pi/2 at the side
    const rr = Math.hypot(x, y);
    const k = rr > 1e-6 ? (ang / (Math.PI / 2)) * 0.5 / rr : 0;
    const ux = z >= 0 ? x : -x;
    uv.setXY(i, 0.5 + ux * k, 0.5 + y * k);
  }
  uv.needsUpdate = true;
  const ball = new Mesh(geo, paintedMaterial(piece, canvasTex(c, disposables), metalRoughMap(c, piece, disposables)));
  const gold = goldMaterial(piece.finish.polish);
  const cap = new Mesh(new CylinderGeometry(0.13, 0.16, 0.14, 48), gold);
  cap.position.y = 0.88;
  const loop = new Mesh(new TorusGeometry(0.08, 0.018, 12, 48), gold);
  loop.position.y = 1.02;
  const root = new Group();
  root.add(ball, cap, loop);
  root.position.y = 1.0;
  return { root, camera: new Vector3(0, 1.15, 4.2), lookY: 1.05, startAngle: -0.35 };
}

// A lathe-turned vase. The painted panel repeats round the belly; above and below, the base coat
// with gold lines at the band edges.
function vase(piece: Piece, disposables: { dispose(): void }[]): Model {
  const s = surfaceFor('vaseBand');
  // Profile from foot to lip. Band rows are evenly spaced so the panel is not stretched.
  const R = 0.62;
  const bandH = (2 * Math.PI * R) / VASE_REPEAT / s.aspect;
  const y0 = 0.42;
  const y1 = y0 + bandH;
  const pts: Vector2[] = [
    new Vector2(0.0, 0),
    new Vector2(0.34, 0),
    new Vector2(0.36, 0.05),
    new Vector2(0.33, 0.1),
    new Vector2(0.42, 0.2),
    new Vector2(0.54, 0.31),
  ];
  const bandStart = pts.length;
  const bandN = 12;
  for (let i = 0; i <= bandN; i++) {
    const t = i / bandN;
    // Gentle belly: widest in the middle of the band.
    pts.push(new Vector2(R - 0.035 * Math.pow(2 * t - 1, 2), y0 + t * bandH));
  }
  const bandEnd = pts.length - 1;
  pts.push(
    new Vector2(0.52, y1 + 0.12),
    new Vector2(0.36, y1 + 0.3),
    new Vector2(0.26, y1 + 0.46),
    new Vector2(0.27, y1 + 0.6),
    new Vector2(0.34, y1 + 0.7),
    new Vector2(0.33, y1 + 0.73),
  );
  const geo = new LatheGeometry(pts, 160);
  // LatheGeometry sets v = index / (points - 1); work out which texture rows the band takes.
  const vA = bandStart / (pts.length - 1);
  const vB = bandEnd / (pts.length - 1);

  const panel = paintedCanvas(piece, 512);
  const W = 2048;
  const H = Math.round((panel.height * (pts.length - 1)) / (bandEnd - bandStart));
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = pigmentCss(piece.baseColor);
  ctx.fillRect(0, 0, W, H);
  // Canvas row 0 is the top (v = 1 with flipY).
  const top = (1 - vB) * H;
  const bot = (1 - vA) * H;
  for (let k = 0; k < VASE_REPEAT; k++) ctx.drawImage(panel, (k * W) / VASE_REPEAT, top, W / VASE_REPEAT, bot - top);
  ctx.fillStyle = GOLD_CSS;
  const lw = Math.max(3, H * 0.006);
  ctx.fillRect(0, top - lw * 2.2, W, lw);
  ctx.fillRect(0, bot + lw * 1.2, W, lw);
  ctx.fillRect(0, H * 0.035, W, lw); // a line under the lip
  const tex = canvasTex(c, disposables);
  tex.wrapS = RepeatWrapping;
  const mat = paintedMaterial(piece, tex, metalRoughMap(c, piece, disposables));
  mat.side = DoubleSide;
  const m = new Mesh(geo, mat);
  const root = new Group();
  root.add(m);
  return { root, camera: new Vector3(0, 1.55, 4.3), lookY: 0.78, startAngle: 0.2 };
}

// A kalamdan: a long pen case with rounded ends. The painted lid is the top; the base and lid
// walls take the base coat, with a thin gold band at the seam between them.
function penCase(piece: Piece, disposables: { dispose(): void }[]): Model {
  const s = surfaceFor('kalamdan');
  const W = 2.5;
  const D = W / s.aspect;
  const H = 0.4;
  const outline = (w: number, d: number, r: number) => {
    const sh = new Shape();
    const x0 = -w / 2, y0 = -d / 2;
    sh.moveTo(x0 + r, y0);
    sh.lineTo(x0 + w - r, y0);
    sh.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + r);
    sh.lineTo(x0 + w, y0 + d - r);
    sh.quadraticCurveTo(x0 + w, y0 + d, x0 + w - r, y0 + d);
    sh.lineTo(x0 + r, y0 + d);
    sh.quadraticCurveTo(x0, y0 + d, x0, y0 + d - r);
    sh.lineTo(x0, y0 + r);
    sh.quadraticCurveTo(x0, y0, x0 + r, y0);
    return sh;
  };
  // Same corner radius as the painted outline, so the lid art meets the edge where it should.
  const r = s.cornerRadius * D;
  const geo = new ExtrudeGeometry(outline(W, D, r), { depth: H, bevelEnabled: false, curveSegments: 24 });
  disposables.push(geo);
  // Caps (material 0): map the lid face onto the painted canvas by position.
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const caps = geo.groups.find((g) => g.materialIndex === 0);
  if (caps) {
    for (let i = caps.start; i < caps.start + caps.count; i++) {
      uv.setXY(i, (pos.getX(i) + W / 2) / W, (pos.getY(i) + D / 2) / D);
    }
    uv.needsUpdate = true;
  }
  const c = paintedCanvas(piece);
  const lid = paintedMaterial(piece, canvasTex(c, disposables), metalRoughMap(c, piece, disposables));
  const body = new Mesh(geo, [lid, plainMaterial(piece)]);
  // Extruded along +z: turn it so the front cap faces up and the art's top edge lies away from us.
  body.rotation.x = -Math.PI / 2;
  const seamGeo = new ExtrudeGeometry(outline(W + 0.012, D + 0.012, r + 0.006), { depth: 0.018, bevelEnabled: false, curveSegments: 24 });
  disposables.push(seamGeo);
  const seam = new Mesh(seamGeo, goldMaterial(piece.finish.polish));
  seam.rotation.x = -Math.PI / 2;
  seam.position.y = H * 0.68;
  const root = new Group();
  root.add(body, seam);
  return { root, camera: new Vector3(0, 2.3, 3.7), lookY: 0.15, startAngle: -0.4 };
}

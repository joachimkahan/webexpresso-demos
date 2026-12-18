/** Signature de Passe Sud : le paysage (ocean) et ses cases. Fichier fabriqué par refonte/sept_sites/scenes/assembler.py : s'y modifie. */
import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color as Color2,
  Mesh,
  PerspectiveCamera,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace as SRGBColorSpace2,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer
} from "../js/vendor/three/three.module.js";

import { Color, SRGBColorSpace } from "../js/vendor/three/three.module.js";
var reduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
var tactile = window.matchMedia("(pointer: coarse)").matches;
var ceder = () => new Promise((suite) => {
  setTimeout(suite, 0);
});
var borne = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
function jeton(nom) {
  const toile = document.createElement("canvas");
  toile.width = 1;
  toile.height = 1;
  const ctx = toile.getContext("2d", { willReadFrequently: true });
  ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(nom).trim() || "oklch(0.6 0 0)";
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return new Color().setRGB(r / 255, g / 255, b / 255, SRGBColorSpace);
}
function ressort(e, cible, raideur, dt) {
  const k = Math.exp(-raideur * dt);
  const d = e.x - cible;
  const t = (e.v + raideur * d) * dt;
  e.x = cible + (d + t) * k;
  e.v = (e.v - raideur * t) * k;
  if (Math.abs(e.x - cible) < 12e-4 && Math.abs(e.v) < 4e-3) {
    e.x = cible;
    e.v = 0;
  }
  return e.x !== cible;
}
var Moteur = class {
  /**
   * @param {{ etats: number[], nb2: number, appliquer: (f: number, poids: number[]) => void, dessiner: () => void,
   *           avancer?: (dt: number) => boolean, raideur?: number, depart2?: number }} o
   */
  constructor(o) {
    this.o = o;
    this.f = { x: o.etats[0], v: 0 };
    this.cible = o.etats[0];
    this.poids = Array.from({ length: o.nb2 }, (_, i) => ({ x: i === (o.depart2 ?? 0) ? 1 : 0, v: 0 }));
    this.choix2 = o.depart2 ?? 0;
    this.image = 0;
    this.avant = 0;
  }
  valeurs2() {
    return this.poids.map((p) => p.x);
  }
  poser() {
    this.o.appliquer(this.f.x, this.valeurs2());
  }
  regler(i, direct = reduit) {
    this.cible = this.o.etats[i];
    if (direct) {
      this.f.x = this.cible;
      this.f.v = 0;
      this.poser();
    }
    this.reveiller();
  }
  regler2(i, direct = reduit) {
    this.choix2 = i;
    if (direct) {
      this.poids.forEach((p, k) => {
        p.x = k === i ? 1 : 0;
        p.v = 0;
      });
      this.poser();
    }
    this.reveiller();
  }
  reveiller() {
    if (!this.image) {
      this.avant = 0;
      this.image = requestAnimationFrame((t) => this.tour(t));
    }
  }
  tour(t) {
    this.image = 0;
    const dt = this.avant ? Math.min((t - this.avant) / 1e3, 0.05) : 1 / 60;
    this.avant = t;
    let bouge = ressort(this.f, this.cible, this.o.raideur ?? 4.2, dt);
    this.poids.forEach((p, k) => {
      if (ressort(p, k === this.choix2 ? 1 : 0, 4.2, dt)) bouge = true;
    });
    if (bouge || this.bougeait) this.poser();
    this.paire = !this.paire;
    if (bouge && this.paire) this.o.garderOmbres?.();
    this.bougeait = bouge;
    const vit = this.o.avancer ? this.o.avancer(dt) : false;
    this.o.dessiner();
    if (bouge || vit) this.image = requestAnimationFrame((u) => this.tour(u));
  }
};
function glisser(toile, tourner, dessiner) {
  let tire = false;
  let x = 0;
  let elan = 0;
  let demande = 0;
  const amortir = () => {
    demande = 0;
    elan *= 0.93;
    tourner(elan);
    dessiner();
    if (Math.abs(elan) > 0.06) demande = requestAnimationFrame(amortir);
  };
  toile.addEventListener("pointerdown", (e) => {
    tire = true;
    x = e.clientX;
    elan = 0;
    toile.setPointerCapture?.(e.pointerId);
  });
  toile.addEventListener("pointermove", (e) => {
    if (!tire) return;
    elan = e.clientX - x;
    x = e.clientX;
    tourner(elan);
    if (!demande) demande = requestAnimationFrame(() => {
      demande = 0;
      dessiner();
    });
  });
  const lacher = () => {
    if (tire && !reduit && !demande && Math.abs(elan) > 0.06) demande = requestAnimationFrame(amortir);
    tire = false;
  };
  toile.addEventListener("pointerup", lacher);
  toile.addEventListener("pointercancel", lacher);
}

var N_ONDES = 8;
var ONDES = [
  [-0.06, 46, 1],
  [0.09, 33, 0.6],
  [-0.19, 20, 0.34],
  [0.27, 12, 0.2],
  [0.03, 7.5, 0.11],
  [-0.5, 5, 0.06],
  [0.62, 3.2, 0.035],
  [-0.25, 2.2, 0.022]
];
var CRANS = [
  { f: 0, haut: 0.035, long: 0.5, cambre: 0.12, mousse: 0, ride: 0.16 },
  { f: 0.33, haut: 0.5, long: 0.6, cambre: 0.82, mousse: 2.6, ride: 0.3 },
  { f: 0.66, haut: 1.4, long: 0.86, cambre: 0.9, mousse: 0.9, ride: 0.34 },
  { f: 1, haut: 2.9, long: 1.16, cambre: 1, mousse: 1.12, ride: 0.42 }
];
function reglage(f) {
  let i = 0;
  while (i < CRANS.length - 2 && f > CRANS[i + 1].f) i += 1;
  const a = CRANS[i];
  const b = CRANS[i + 1];
  const t = borne((f - a.f) / (b.f - a.f));
  const e = t * t * (3 - 2 * t);
  return Object.fromEntries(Object.keys(a).map((c) => [c, a[c] + (b[c] - a[c]) * e]));
}
var SOMMET = (
  /* glsl */
  `
uniform vec4 uOnde[${N_ONDES}];
uniform vec2 uOnde2[${N_ONDES}];
uniform float uTemps;
varying vec3 vMonde;
varying vec3 vNormale;
varying vec2 vRepos;
varying float vCrete;
varying float vHaut;
void main() {
    vec3 d = vec3(0.0);
    float nx = 0.0, nz = 0.0, ny = 1.0, cr = 0.0;
    for (int i = 0; i < ${N_ONDES}; i++) {
        vec4 o = uOnde[i];
        vec2 q = uOnde2[i];
        float k = o.z;
        float theta = k * (o.x * position.x + o.y * position.z) - q.y * uTemps;
        float c = cos(theta), s = sin(theta);
        d.x += q.x * o.w * o.x * c;
        d.z += q.x * o.w * o.y * c;
        d.y += o.w * s;
        float wa = k * o.w;
        nx -= o.x * wa * c;
        nz -= o.y * wa * c;
        ny -= q.x * wa * s;
        cr += q.x * wa * s;
    }
    vMonde = (modelMatrix * vec4(position + d, 1.0)).xyz;
    vRepos = position.xz;
    vNormale = normalize(vec3(nx, ny, nz));
    vCrete = cr;
    vHaut = d.y;
    gl_Position = projectionMatrix * viewMatrix * vec4(vMonde, 1.0);
}`
);
var CIEL = (
  /* glsl */
  `
uniform vec3 uHorizon;
uniform vec3 uZenith;
uniform vec3 uSoleil;
uniform vec3 uSoleilDir;
uniform float uNuages;
uniform float uTemps;
float hachis(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float bruit(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hachis(i), hachis(i + vec2(1.0, 0.0)), f.x), mix(hachis(i + vec2(0.0, 1.0)), hachis(i + vec2(1.0, 1.0)), f.x), f.y);
}
vec3 voute(vec3 d) {
    float h = clamp(d.y, 0.0, 1.0);
    return mix(uHorizon, uZenith, pow(h, 0.5));
}
vec3 ciel(vec3 d) {
    vec3 c = voute(d);
    float s = max(dot(d, uSoleilDir), 0.0);
    c += uSoleil * (smoothstep(0.99964, 0.99976, s) * 3.0 + pow(s, 420.0) * 0.42 + pow(s, 24.0) * 0.26 + pow(s, 4.0) * 0.1);
    return c;
}`
);
var FRAG_EAU = (
  /* glsl */
  `
${CIEL}
uniform vec3 uProfond;
uniform vec3 uMoyen;
uniform vec3 uTransluc;
uniform vec3 uEcume;
uniform float uMousse;
uniform float uCambre;
uniform float uHauteur;
uniform float uRide;
varying vec3 vMonde;
varying vec3 vNormale;
varying vec2 vRepos;
varying float vCrete;
varying float vHaut;
vec2 pente(vec2 p) {
    float a = bruit(p);
    return vec2(bruit(p + vec2(0.12, 0.0)) - a, bruit(p + vec2(0.0, 0.12)) - a) / 0.12;
}
void main() {
    vec3 V = normalize(cameraPosition - vMonde);
    float dist = length(cameraPosition - vMonde);
    vec2 xz = vRepos;
    // rides du vent : cassent le lisse de la surface près de nous, s'effacent au loin
    float pres = 1.0 / (1.0 + dist * dist / 1500.0);
    vec2 g = pente(xz * vec2(0.9, 1.7) + uTemps * vec2(0.25, 0.8)) * 0.55 + pente(xz * vec2(2.6, 4.2) - uTemps * vec2(0.5, -1.1)) * 0.3;
    vec3 N = normalize(normalize(vNormale) + vec3(-g.x, 0.0, -g.y) * uRide * (0.12 + pres));
    float cosv = max(dot(N, V), 0.0);
    float fres = 0.03 + 0.97 * pow(1.0 - cosv, 5.0);
    vec3 R = reflect(-V, N);
    R.y = abs(R.y);
    vec3 reflet = ciel(normalize(R));
    float h01 = clamp(vHaut / max(uHauteur * 1.6, 0.05) * 0.5 + 0.5, 0.0, 1.0);
    vec3 eau = mix(uProfond, uMoyen, smoothstep(0.1, 0.9, h01));
    vec3 L = uSoleilDir;
    // lumière qui traverse la vague près de la crête
    float trans = pow(max(dot(V, -normalize(L + N * 0.35)), 0.0), 3.0) * smoothstep(0.35, 0.95, h01);
    eau += uTransluc * trans * (0.9 + 1.2 * uCambre);
    eau += uTransluc * 0.2 * smoothstep(0.45, 1.0, h01) * uCambre;
    vec3 H = normalize(L + V);
    float spec = pow(max(dot(N, H), 0.0), 320.0) * 2.2 + pow(max(dot(N, H), 0.0), 46.0) * 0.1;
    vec3 col = mix(eau, reflet, fres) + uSoleil * spec;
    // écume : la crête casse, la mousse s'étire derrière elle et se déchire en dentelle
    float cr = vCrete / max(uCambre, 0.05);
    float masse = min(smoothstep(0.42, 1.08, cr) * uMousse, 1.1);
    vec2 p = xz * vec2(0.26, 1.45) + vec2(0.0, uTemps * 0.3);
    float v1 = abs(bruit(p * 1.5 + bruit(p * 3.1)) - 0.5) * 2.0;
    float v2 = abs(bruit(p * 4.3 + 7.0) - 0.5) * 2.0;
    float v3 = abs(bruit(xz * 10.0 + 3.0) - 0.5) * 2.0;
    float dentelle = 1.0 - (v1 * 0.5 + v2 * 0.34 + v3 * 0.2);
    // trois épaisseurs : un voile large et léger, des filets, et la mousse franche seulement au sommet
    float voile = smoothstep(0.08, 0.8, masse) * smoothstep(0.3, 0.85, dentelle) * 0.4;
    float filets = smoothstep(1.02 - masse * 0.5, 1.2 - masse * 0.3, dentelle) * 0.85;
    float franche = smoothstep(0.72, 1.0, masse) * smoothstep(0.38, 0.75, dentelle) * 0.9;
    float ecume = max(voile, max(filets, franche)) * smoothstep(0.02, 0.25, masse);
    ecume *= 1.0 - smoothstep(60.0, 190.0, dist) * 0.5;
    float lum = 0.72 + 0.36 * max(dot(N, normalize(vec3(L.x * 0.6, 0.85, L.z * 0.4))), 0.0);
    col = mix(col, mix(uEcume, voute(vec3(0.0, 0.1, 0.0)), 0.22) * lum + uSoleil * 0.1, clamp(ecume, 0.0, 1.0) * 0.95);
    float brume = 1.0 - exp(-pow(dist / 230.0, 2.0));
    col = mix(col, mix(uHorizon, ciel(normalize(vec3(-V.x, 0.015, -V.z))), 0.5), clamp(brume, 0.0, 1.0));
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
}`
);
var SOMMET_CIEL = (
  /* glsl */
  `
varying vec3 vDir;
void main() {
    vDir = normalize(position);
    vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0);
    gl_Position = p.xyww;
}`
);
var FRAG_CIEL = (
  /* glsl */
  `
${CIEL}
varying vec3 vDir;
void main() {
    vec3 d = normalize(vDir);
    vec3 col = ciel(d);
    // couverture du ciel gris : deux bancs de nuages bas, étirés vers l'horizon
    vec2 q = d.xz / (max(d.y, 0.0) + 0.12);
    float n = bruit(q * vec2(0.9, 1.6)) * 0.6 + bruit(q * vec2(2.1, 3.8) + 4.0) * 0.28 + bruit(q * vec2(5.0, 8.0)) * 0.12;
    col *= 1.0 - uNuages * 0.3 * smoothstep(0.35, 0.75, n) * smoothstep(0.0, 0.12, d.y);
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
}`
);
function grille(nx, nz) {
  const pos = new Float32Array((nx + 1) * (nz + 1) * 3);
  let o = 0;
  for (let j = 0; j <= nz; j += 1) {
    const z = 16 - Math.pow(j / nz, 2.3) * 520;
    const larg = 44 + Math.abs(z - 16) * 1.5;
    for (let i = 0; i <= nx; i += 1) {
      pos[o] = (i / nx - 0.5) * 2 * larg;
      pos[o + 2] = z;
      o += 3;
    }
  }
  const idx = new Uint32Array(nx * nz * 6);
  let k = 0;
  for (let j = 0; j < nz; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      const a = j * (nx + 1) + i;
      const c = a + nx + 1;
      idx[k++] = a;
      idx[k++] = a + 1;
      idx[k++] = c;
      idx[k++] = a + 1;
      idx[k++] = c + 1;
      idx[k++] = c;
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(pos, 3));
  g.setIndex(new BufferAttribute(idx, 1));
  return g;
}
async function creer(toile) {
  const rendu = new WebGLRenderer({ canvas: toile, antialias: !tactile, alpha: false, powerPreference: "high-performance" });
  rendu.outputColorSpace = SRGBColorSpace2;
  rendu.debug.checkShaderErrors = false;
  const scene = new Scene();
  const camera = new PerspectiveCamera(38, 1.7, 0.5, 1400);
  const nuit = jeton("--color-inverse-bg");
  const primaire = jeton("--color-primary");
  const jaune = jeton("--color-accent");
  const papier = jeton("--color-inverse-text");
  const lagon = new Color2().setRGB(0.06, 0.62, 0.66, SRGBColorSpace2);
  const peche = new Color2().setRGB(1, 0.66, 0.4, SRGBColorSpace2);
  const ardoise = new Color2().setRGB(0.4, 0.47, 0.53, SRGBColorSpace2);
  const fondu = (a, b, t) => a.clone().lerp(b, t);
  const CIELS = [
    {
      uHorizon: fondu(jaune, peche, 0.5).lerp(papier, 0.28),
      uZenith: fondu(primaire, papier, 0.2).multiplyScalar(0.72),
      uSoleil: fondu(jaune, peche, 0.62),
      uProfond: fondu(nuit, primaire, 0.12),
      uMoyen: fondu(nuit, primaire, 0.5),
      uTransluc: fondu(lagon, primaire, 0.15),
      dir: [0.24, 0.1, -1],
      nuages: 0
    },
    {
      uHorizon: fondu(papier, lagon, 0.14),
      uZenith: fondu(primaire, papier, 0.12).lerp(lagon, 0.34),
      uSoleil: fondu(papier, jaune, 0.25).multiplyScalar(0.7),
      uProfond: fondu(nuit, primaire, 0.5),
      uMoyen: fondu(primaire, lagon, 0.62),
      uTransluc: fondu(lagon, papier, 0.1),
      dir: [0.5, 0.62, -0.8],
      nuages: 0
    },
    {
      uHorizon: fondu(papier, ardoise, 0.42),
      uZenith: fondu(ardoise, papier, 0.12),
      uSoleil: new Color2(0, 0, 0),
      uProfond: fondu(nuit, ardoise, 0.3),
      uMoyen: fondu(ardoise, lagon, 0.28).multiplyScalar(0.6),
      uTransluc: fondu(lagon, ardoise, 0.55).multiplyScalar(0.5),
      dir: [0.2, 0.5, -1],
      nuages: 1
    }
  ];
  const uniformes = {
    uOnde: { value: Array.from({ length: N_ONDES }, () => new Vector4()) },
    uOnde2: { value: Array.from({ length: N_ONDES }, () => new Vector2()) },
    uTemps: { value: 3 },
    uMousse: { value: 0 },
    uCambre: { value: 0.1 },
    uHauteur: { value: 0.1 },
    uRide: { value: 0.2 },
    uNuages: { value: 0 },
    uEcume: { value: fondu(papier, new Color2(1, 1, 1), 0.4) },
    uSoleilDir: { value: new Vector3(0, 0.1, -1) },
    ...Object.fromEntries(["uHorizon", "uZenith", "uSoleil", "uProfond", "uMoyen", "uTransluc"].map((n) => [n, { value: new Color2() }]))
  };
  const eau = new Mesh(grille(tactile ? 160 : 260, tactile ? 220 : 340), new ShaderMaterial({ uniforms: uniformes, vertexShader: SOMMET, fragmentShader: FRAG_EAU }));
  eau.frustumCulled = false;
  const voute = new Mesh(new SphereGeometry(1, 24, 16), new ShaderMaterial({ uniforms: uniformes, vertexShader: SOMMET_CIEL, fragmentShader: FRAG_CIEL, side: BackSide, depthWrite: false }));
  voute.frustumCulled = false;
  voute.renderOrder = -1;
  scene.add(voute, eau);
  let mise = { w: 0, h: 0, d: 0 };
  let temps = 3;
  let bandes = null;
  let pause = reduit;
  let visible = true;
  let mer = 0;
  const viser = (f) => {
    const dessus = bandes ? 4.6 : 3.3 + 2.5 * f;
    camera.position.set(0, dessus, 13);
    camera.lookAt(0, dessus * 0.2 + (camera.aspect > 2.1 ? 0.9 : -0.4), -60);
  };
  const poserHoule = (f) => {
    const r = reglage(f);
    const somme = ONDES.reduce((s, o) => s + o[2], 0);
    ONDES.forEach((o, i) => {
      const k = 2 * Math.PI / (o[1] * r.long);
      const A = r.haut * o[2];
      uniformes.uOnde.value[i].set(Math.sin(o[0]), Math.cos(o[0]), k, A);
      uniformes.uOnde2.value[i].set(Math.min(r.cambre / (Math.max(k * A, 1e-4) * N_ONDES * 0.55), 1), Math.sqrt(9.81 * k) * 0.42);
    });
    uniformes.uMousse.value = r.mousse;
    uniformes.uCambre.value = Math.max(r.cambre * 0.8, 0.05);
    uniformes.uHauteur.value = r.haut * somme * 0.6;
    uniformes.uRide.value = r.ride;
    viser(f);
  };
  const appliquer = (f, poids) => {
    mer = f;
    const total = poids.reduce((s, p) => s + p, 0) || 1;
    ["uHorizon", "uZenith", "uSoleil", "uProfond", "uMoyen", "uTransluc"].forEach((n) => {
      const c = uniformes[n].value.setRGB(0, 0, 0);
      CIELS.forEach((s, i) => {
        const p = poids[i] / total;
        c.r += s[n].r * p;
        c.g += s[n].g * p;
        c.b += s[n].b * p;
      });
    });
    const dir = uniformes.uSoleilDir.value.set(0, 0, 0);
    CIELS.forEach((s, i) => dir.addScaledVector(new Vector3(...s.dir).normalize(), poids[i] / total));
    dir.normalize();
    uniformes.uNuages.value = poids[2] / total;
    poserHoule(f);
  };
  const tailler = (w, h2, densite = Math.min(window.devicePixelRatio || 1, tactile ? 1.5 : 1.75)) => {
    if (w < 2 || h2 < 2 || mise.w === w && mise.h === h2 && mise.d === densite) return;
    mise = { w, h: h2, d: densite };
    rendu.setPixelRatio(densite);
    rendu.setSize(Math.round(w), Math.round(h2), false);
    camera.aspect = w / h2;
    camera.fov = camera.aspect < 0.9 ? 58 : camera.aspect < 1.4 ? 46 : camera.aspect < 2.1 ? 37 : 28;
    viser(mer);
    camera.updateProjectionMatrix();
  };
  const dessiner = () => {
    uniformes.uTemps.value = temps;
    if (!bandes) {
      rendu.setScissorTest(false);
      rendu.render(scene, camera);
      return;
    }
    rendu.setScissorTest(true);
    bandes.forEach((b) => {
      if (b.d - b.g < 1e-3) return;
      poserHoule(b.f);
      rendu.setScissor(b.g * mise.w, 0, (b.d - b.g) * mise.w + 1, mise.h);
      rendu.render(scene, camera);
    });
  };
  const moteur = new Moteur({
    etats: [0, 0.33, 0.66, 1],
    nb2: 3,
    appliquer,
    dessiner,
    raideur: 3.4,
    avancer: (dt) => {
      if (pause || !visible) return false;
      temps += dt;
      return true;
    }
  });
  glisser(toile, (dx) => {
    temps += dx * 0.03;
  }, dessiner);
  moteur.poser();
  tailler(toile.clientWidth, toile.clientHeight);
  await rendu.compileAsync(scene, camera);
  return {
    moteur,
    tailler,
    dessiner,
    rendu,
    appliquer,
    lire: () => ({ ...mise }),
    vivant: !reduit,
    pauser: (v) => {
      pause = v;
      if (!v) moteur.reveiller();
    },
    montrer: (v) => {
      visible = v;
      if (v) moteur.reveiller();
    },
    bandes: (b) => {
      bandes = b;
    }
  };
}

var h = (balise, classe, texte) => {
  const e = document.createElement(balise);
  if (classe) e.className = classe;
  if (texte) e.textContent = texte;
  return e;
};
function groupe({ nom, cases, depart = 0 }, { image, surChoix }) {
  const racine = h("fieldset", "paysage-groupe");
  racine.dataset.n = String(cases.length);
  racine.append(h("legend", "paysage-groupe-nom", nom));
  const rangee = h("div", "paysage-rangee");
  const fond = h("span", "paysage-fond");
  if (!image) rangee.append(fond);
  const phrases = h("div", "paysage-phrases");
  phrases.setAttribute("aria-hidden", "true");
  const annonce = h("p", "paysage-annonce");
  annonce.setAttribute("aria-live", "polite");
  const lignes = cases.map(([, phrase]) => h("p", "", phrase));
  phrases.append(...lignes);
  const marquer = (i) => {
    fond.style.setProperty("--paysage-i", i);
    etiquettes.forEach((c, k) => c.toggleAttribute("data-actif", k === i));
    lignes.forEach((l, k) => l.toggleAttribute("data-actif", k === i));
    annonce.textContent = cases[i][1];
  };
  const etiquettes = cases.map(([texte], i) => {
    const c = h("label", "paysage-case");
    const r = h("input");
    r.type = "radio";
    r.name = nom;
    r.checked = i === depart;
    const choisir = () => {
      rangee.dataset.touche = "";
      marquer(i);
      surChoix(i);
    };
    r.addEventListener("change", choisir);
    r.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "mouse" || e.button !== 0 || r.checked) return;
      r.checked = true;
      choisir();
    });
    c.append(r);
    if (image) c.append(h("canvas", "paysage-vue"));
    c.append(h("span", "paysage-case-nom", texte));
    return c;
  });
  rangee.append(...etiquettes);
  marquer(depart);
  racine.append(rangee, phrases, annonce);
  return { racine, etiquettes };
}
var approche = (el) => new Promise((suite) => {
  const o = new IntersectionObserver(([e]) => {
    if (e.isIntersecting) {
      o.disconnect();
      suite();
    }
  }, { rootMargin: "90px" });
  o.observe(el);
});
function boutonPause(vue, nom) {
  const b = h("button", "paysage-pause");
  b.type = "button";
  const dire = (v) => {
    b.setAttribute("aria-pressed", String(v));
    b.setAttribute("aria-label", `${v ? "Reprendre" : "Mettre en pause"} ${nom}`);
  };
  dire(false);
  b.addEventListener("click", () => {
    const v = b.getAttribute("aria-pressed") !== "true";
    dire(v);
    vue.pauser(v);
  });
  return b;
}
async function brancher({ creer: creer2, version, premier, second, mouvement }) {
  const bloc = document.querySelector("[data-piece]");
  const section = bloc?.closest("[data-section]");
  const fiche = section?.querySelector(".piece-fiche");
  const liste = section?.querySelector("[data-piece-etapes]");
  const secours = bloc?.querySelector(".piece-secours");
  if (!fiche || !liste || !secours) return;
  let vue = null;
  const cases = [...liste.children].map((li) => [li.querySelector(".piece-etape-nom").textContent.trim(), li.querySelector(".piece-etape-detail").textContent.trim()]);
  const g1 = groupe({ nom: premier, cases }, { image: version === "images", surChoix: (i) => vue?.moteur.regler(i) });
  const g2 = version === "reglages" ? groupe(second, { surChoix: (i) => vue?.moteur.regler2(i) }) : null;
  g1.etiquettes[1].querySelector("input").dataset.sceneCommande = "";
  const vignettes = g1.etiquettes.map((c) => c.querySelector("canvas")).filter(Boolean);
  const cadre = h("div", "paysage-cadre");
  const toile = h("canvas", "paysage-toile");
  toile.setAttribute("role", "img");
  toile.setAttribute("aria-label", secours.querySelector("img")?.alt || "");
  const place = fiche.parentNode;
  const suite = fiche.nextSibling;
  cadre.append(secours);
  liste.remove();
  section.removeAttribute("data-cadran-attendu");
  fiche.append(g1.racine, ...g2 ? [g2.racine] : []);
  bloc.dataset.paysage = version;
  bloc.append(cadre, fiche);
  const revenir = () => {
    vue?.montrer?.(false);
    g1.racine.remove();
    g2?.racine.remove();
    fiche.append(liste);
    place.insertBefore(fiche, suite);
    cadre.replaceWith(secours);
    delete bloc.dataset.paysage;
    bloc.dataset.signature = "secours";
  };
  const tirerVignettes = async () => {
    if (!vignettes.length) return;
    const m = vue.lire();
    const { clientWidth: w, clientHeight: ht } = vignettes[0];
    for (const [i, c] of vignettes.entries()) {
      await ceder();
      vue.appliquer(vue.moteur.o.etats[i], vue.moteur.valeurs2());
      vue.tailler(w, ht, 2);
      vue.dessiner();
      c.width = vue.rendu.domElement.width;
      c.height = vue.rendu.domElement.height;
      c.getContext("2d").drawImage(vue.rendu.domElement, 0, 0);
      vue.moteur.poser();
      vue.tailler(m.w, m.h, m.d);
      vue.dessiner();
    }
  };
  try {
    cadre.prepend(toile);
    vue = await creer2(toile);
    await approche(cadre);
    await tirerVignettes();
    const choisie = (g) => g.etiquettes.findIndex((c) => c.hasAttribute("data-actif"));
    vue.moteur.regler(choisie(g1), true);
    if (g2) vue.moteur.regler2(choisie(g2), true);
    vue.dessiner();
  } catch {
    revenir();
    return;
  }
  secours.remove();
  if (vue.vivant) cadre.append(boutonPause(vue, mouvement));
  vue.moteur.reveiller();
  if (vue.montrer) new IntersectionObserver(([e]) => vue.montrer(e.isIntersecting)).observe(cadre);
  let attente = 0;
  const mesure = new ResizeObserver(([e]) => {
    const { width, height } = e.contentRect;
    if (Math.abs(width - vue.lire().w) < 1 && Math.abs(height - vue.lire().h) < (tactile ? 2 : 1)) return;
    clearTimeout(attente);
    attente = setTimeout(() => {
      vue.moteur.poser();
      vue.tailler(width, height);
      vue.dessiner();
      tirerVignettes();
    }, vignettes.length ? 160 : 0);
  });
  mesure.observe(cadre);
  toile.addEventListener("webglcontextlost", () => {
    mesure.disconnect();
    revenir();
  }, { once: true });
  bloc.dataset.signature = "prete";
}

brancher({ creer, version: "reglages", premier: "La houle", second: { nom: "Le ciel", depart: 0, cases: [
  ["Soleil bas", "La lumière passe à travers le haut des vagues."],
  ["Plein jour", "L’eau est claire, les séries se voient de loin."],
  ["Ciel gris", "Moins de monde à l’eau, la houle est la même."]
] }, mouvement: "la houle" });

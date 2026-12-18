/**
 * Signature de Maison Garance : une pivoine qui remplit le cadre et s'ouvre, du bouton serré à la pleine fleur.
 * Chaque pétale est une nappe pliée par la carte graphique : fermé, il épouse une sphère ; ouvert, il se déploie, se creuse et se
 * froisse au bord. Les pétales de garde partent d'abord, le cœur ensuite, jusqu'aux étamines. Autour, d'autres pivoines du même
 * bouquet suivent avec un léger retard. Les cases du socle (piece:reglage) donnent le stade ; un glisser horizontal sur la fleur le
 * fait varier en continu, puis rejoint la case la plus proche. Aucun rendu au repos. Aucun modèle téléchargé, aucune texture.
 */
import {
    Color, CylinderGeometry, DirectionalLight, DoubleSide, Euler, Fog, Group, HemisphereLight, InstancedBufferAttribute, InstancedMesh,
    LatheGeometry, Matrix4, MeshDepthMaterial, MeshStandardMaterial, NeutralToneMapping, PCFShadowMap, PerspectiveCamera,
    PlaneGeometry, Quaternion, RGBADepthPacking, Scene, SRGBColorSpace, Vector2, Vector3, WebGLRenderer,
} from '../js/vendor/three/three.module.js';

// tirage fixe : le bouquet est le même à chaque visite
function graine(n) {
    let s = n >>> 0;
    return () => {
        s = (s + 0x6d2b79f5) >>> 0;
        let t = s;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
const mele = (a, b, x) => a + (b - a) * x;

/* Forme d'un pétale : p.x de -1 à 1 en travers, p.y de 0 à 1 du pied au bord. La ligne du milieu est un arc (angle de départ a,
   courbure k), la largeur s'enroule autour d'un rayon rc. */
const FORME = /* glsl */`
attribute vec4 aPlace;   // azimut, rang (0 garde, 1 coeur), hasard, retard d'ouverture
attribute vec4 aTaille;  // longueur, demi-largeur, rayon du pied, hauteur du pied
attribute vec4 aOuvert;  // angle de depart, courbure totale, rayon en travers, froissement
uniform float uOuverture, uHaut;
varying vec4 vPetale;
varying float vOuvre;
float ouvre() {
    return smoothstep(0.0, 1.0, clamp(uOuverture * 1.75 - aPlace.w, 0.0, 1.0));
}
vec3 petale(vec2 p, float o) {
    float u = p.x, v = p.y, h = aPlace.z * 6.2831;
    float fr = aOuvert.w;
    float onde = sin(u * 3.1 + h) + 0.5 * sin(u * 7.3 + h * 2.3);
    float L = aTaille.x;
    float s = v * uHaut * L * (1.0 - 0.26 * pow(abs(u), 2.8) + 0.045 * fr * onde);
    float a = mix(1.45 - 0.02 * aPlace.z, aOuvert.x, o);
    a += 0.22 * smoothstep(0.66, 1.0, uOuverture) * o * (1.0 - 0.45 * aPlace.y);
    float b = mix(-2.9 + 0.42 * aPlace.z * step(aPlace.y, 0.14), aOuvert.y, o);
    float k = b / L;
    float i = a + k * s;
    float r = aTaille.z * mix(0.2, 1.0, o) + (cos(a) - cos(i)) / k;
    float y = aTaille.w + (sin(i) - sin(a)) / k;
    float w = aTaille.y * mix(0.72, 1.0, o) * (0.34 + 0.66 * smoothstep(0.0, 0.55, v)) * (1.0 - 0.18 * smoothstep(0.7, 1.0, v));
    float rc = mix(max(r, 0.012), aOuvert.z, max(o, 0.0));
    float psi = clamp(u * w / rc, -2.2, 2.2);
    float d = (1.0 - cos(psi)) * rc;
    float plis = v * v * (0.04 * smoothstep(0.0, 0.2, r) + 0.96 * o) * fr;
    d += 0.05 * plis * (sin(u * 4.2 + h * 1.7 + v * 1.5) + 0.4 * sin(u * 8.6 + v * 3.0 + h * 3.1));
    d -= 0.10 * o * v * v * v * aTaille.x * (0.4 + aPlace.z);
    d += (0.45 * min(aPlace.y, 0.14) - 0.05 * max(0.0, 1.0 - aPlace.y / 0.15) * smoothstep(0.45, 1.0, max(abs(u), v * 0.9))) * (1.0 - o) * smoothstep(0.0, 0.2, r) + 0.03 * o * sin(v * 5.0 + h) * u;
    float lat = sin(psi) * rc;
    // ferme, le petale s'enroule autour de l'axe (surfaces emboitees, sans croisement) ; ouvert, autour de sa propre nervure
    vec2 dedans = mix(vec2(-1.0, 0.0), vec2(-cos(i), sin(i)), o);
    vec3 q = vec3(r + dedans.x * d, y + dedans.y * d, lat);
    float c = cos(aPlace.x), z = sin(aPlace.x);
    return vec3(c * q.x + z * q.z, q.y, -z * q.x + c * q.z);
}`;

const SOMMET = /* glsl */`
float oo = ouvre();
vec2 pp = vec2(position.x, position.y);
vec3 ici = petale(pp, oo);`;

function plier(matiere, uniformes, profondeur) {
    matiere.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, uniformes);
        shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${FORME}`);
        if (profondeur) {
            shader.vertexShader = shader.vertexShader
                .replace('#include <begin_vertex>', `${SOMMET}\nvec3 transformed = ici;`);
            return;
        }
        shader.vertexShader = shader.vertexShader
            .replace('#include <beginnormal_vertex>', `${SOMMET}
                float eu = pp.x > 0.9 ? -0.03 : 0.03, ev = pp.y > 0.9 ? -0.03 : 0.03;
                vec3 tu = (petale(pp + vec2(eu, 0.0), oo) - ici) / eu;
                vec3 tv = (petale(pp + vec2(0.0, ev), oo) - ici) / ev;
                vec3 objectNormal = normalize(cross(tu, tv) + vec3(1e-6));
                vPetale = vec4(pp, aPlace.y, aPlace.z);
                vOuvre = oo;`)
            .replace('#include <begin_vertex>', 'vec3 transformed = ici;');
        shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', `#include <common>
                varying vec4 vPetale;
                varying float vOuvre;
                uniform vec3 uPale, uVif, uPied;`)
            .replace('#include <color_fragment>', `
                float bord = smoothstep(0.55, 1.0, vPetale.y), pied = 1.0 - smoothstep(0.0, 0.55, vPetale.y);
                float veine = sin(vPetale.x * 34.0 + sin(vPetale.y * 5.0 + vPetale.w * 9.0) * 1.6) * 0.5 + 0.5;
                float fine = sin(vPetale.x * 91.0 + vPetale.y * 7.0) * 0.5 + 0.5;
                vec3 teinte = mix(uVif, uPale, clamp(0.16 + 0.62 * bord + 0.35 * (vPetale.w - 0.5) + 0.25 * (1.0 - vPetale.z), 0.0, 1.0));
                teinte = mix(teinte, uPied, 0.75 * pied) * (0.9 + 0.2 * fract(vPetale.w * 7.31));
                teinte *= 1.0 - (0.07 * veine + 0.04 * fine) * (1.0 - 0.6 * bord);
                diffuseColor.rgb = teinte;
                float creux = mix(1.0, mix(0.34, 1.0, smoothstep(0.0, 0.75, vPetale.y)), 0.45 + 0.55 * vOuvre);`)
            .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
                #if NUM_DIR_LIGHTS > 0
                float passe = max(0.0, dot(-normal, directionalLights[0].direction));
                reflectedLight.directDiffuse += passe * 0.34 * directionalLights[0].color * diffuseColor.rgb * mix(diffuseColor.rgb, vec3(1.0), 0.25);
                #endif
                reflectedLight.directDiffuse *= mix(0.65, 1.0, creux);
                reflectedLight.indirectDiffuse *= mix(uVif * uVif * 1.5, vec3(1.0), 0.25 + 0.6 * creux) * mix(0.8, 1.0, creux);`);
    };
    matiere.customProgramCacheKey = () => (profondeur ? 'pivoine-ombre' : 'pivoine');
    return matiere;
}

// les pétales d'une fleur, du plus grand (garde) au plus petit (coeur), tournés de l'angle d'or
function petalesDe(hasard, n) {
    const liste = [];
    for (let i = 0; i < n; i += 1) {
        const t = i / (n - 1);
        const garde = t < 0.13;
        const coeur = Math.max(0, (t - 0.13) / 0.87);
        const L = garde ? mele(1.36, 1.2, t / 0.13) : mele(1.14, 0.5, coeur ** 0.8) * (0.9 + 0.2 * hasard());
        liste.push({
            place: [i * 2.39996 + (hasard() - 0.5) * 0.35, t, hasard(), t * 0.72 + (hasard() - 0.5) * 0.06],
            taille: [L, garde ? 0.74 : mele(0.5, 0.22, coeur) * (0.85 + 0.35 * hasard()), mele(0.2, 0.05, t), 0.02 + 0.1 * t],
            ouvert: [
                garde ? 1.5 + 0.12 * hasard() : mele(1.3, 0.5, coeur ** 1.1) + (hasard() - 0.5) * 0.26,
                garde ? -0.55 - 0.3 * hasard() : -mele(0.95, 0.75, coeur) + (hasard() - 0.5) * 0.5,
                garde ? 1.0 : mele(0.6, 0.26, coeur),
                garde ? 0.55 : mele(0.7, 0.9, coeur),
            ],
        });
    }
    return liste;
}

function nappe(petales, poses, uniformes, finesse, ombre) {
    const geo = new PlaneGeometry(2, 1, finesse[0], finesse[1]);
    geo.translate(0, 0.5, 0);
    const total = petales.length * poses.length;
    const lots = { aPlace: new Float32Array(total * 4), aTaille: new Float32Array(total * 4), aOuvert: new Float32Array(total * 4) };
    const matiere = plier(new MeshStandardMaterial({ roughness: 0.72, metalness: 0, side: DoubleSide }), uniformes, false);
    const fleurs = new InstancedMesh(geo, matiere, total);
    poses.forEach((pose, f) => petales.forEach((p, i) => {
        const n = f * petales.length + i;
        lots.aPlace.set([p.place[0], p.place[1], p.place[2], p.place[3] + pose.retard], n * 4);
        lots.aTaille.set(p.taille, n * 4);
        lots.aOuvert.set(p.ouvert, n * 4);
        fleurs.setMatrixAt(n, pose.matrice);
    }));
    Object.entries(lots).forEach(([nom, t]) => geo.setAttribute(nom, new InstancedBufferAttribute(t, 4)));
    fleurs.frustumCulled = false;
    fleurs.receiveShadow = true;
    fleurs.castShadow = ombre;
    fleurs.customDepthMaterial = plier(new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: DoubleSide }), uniformes, true);
    return fleurs;
}

const pose = (x, y, z, echelle, inclinX, inclinZ, tour, retard) => ({
    matrice: new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(inclinX, tour, inclinZ, 'XZY')), new Vector3(echelle, echelle, echelle)),
    retard,
});

// feuille de pivoine : longue, pliée en gouttière, courbée vers le bas
function feuille() {
    const g = new PlaneGeometry(2, 1, 6, 14);
    g.translate(0, 0.5, 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i += 1) {
        const u = p.getX(i);
        const v = p.getY(i);
        const l = 0.21 * Math.sin(Math.PI * Math.min(1, v * 0.96 + 0.04) ** 0.8);
        p.setXYZ(i, v * 1.7, -0.42 * v * v + 0.14 * Math.abs(u) * Math.sin(Math.PI * v) + 0.02 * Math.sin(v * 22 + u * 3), u * l);
    }
    g.computeVertexNormals();
    return g;
}

function bouquet(couleurs, { leger = false } = {}) {
    const groupe = new Group();
    const hasard = graine(2512);
    const uniformes = {
        uOuverture: { value: 0 },
        uHaut: { value: 1 },
        uPale: { value: couleurs.pale },
        uVif: { value: couleurs.vif },
        uPied: { value: couleurs.pied },
    };
    const principale = nappe(petalesDe(hasard, leger ? 72 : 96), [pose(0, 0, 0, 1, 0.42, -0.1, 0.4, 0)], uniformes, leger ? [16, 18] : [20, 22], true);
    const autour = nappe(petalesDe(graine(77), 46), [
        pose(-2.15, -0.75, -0.95, 0.9, 0.35, 0.35, 1.2, 0.1),
        pose(2.1, -0.55, -1.25, 0.95, 0.2, -0.4, 2.6, 0.16),
        pose(0.35, 0.15, -2.5, 0.95, 0.1, 0.05, 3.9, 0.05),
        pose(-1.5, -1.5, 1.05, 0.75, 0.8, 0.5, 5.1, 0.2),
        pose(1.75, -1.45, 0.85, 0.78, 0.7, -0.4, 0.7, 0.12),
        pose(-3.6, -0.4, -2.6, 0.95, 0.2, 0.3, 2.2, 0.18),
        pose(3.5, -0.3, -2.8, 0.95, 0.1, -0.3, 4.4, 0.08),
    ], uniformes, [8, 9], true);
    // sépales : le calice vert enserre le bouton, puis se rabat sous la fleur
    const calice = Array.from({ length: 6 }, (_, i) => ({
        place: [i * 2.39996 + 0.5, -0.06 - 0.012 * i, hasard(), -0.05],
        taille: [1.36, i % 2 ? 0.2 : 0.3, 0.2, 0],
        ouvert: [1.95, 0.5, 0.5, 0.35],
    }));
    const sepales = nappe(calice, [pose(0, 0, 0, 1, 0.42, -0.1, 0.4, 0)], {
        uOuverture: uniformes.uOuverture,
        uHaut: { value: 0.5 },
        uPale: { value: couleurs.feuille.clone().multiplyScalar(1.7) },
        uVif: { value: couleurs.feuille.clone().multiplyScalar(1.15) },
        uPied: { value: couleurs.feuille },
    }, [10, 12], true);
    groupe.add(principale, autour, sepales);

    const vert = new MeshStandardMaterial({ color: couleurs.feuille, roughness: 0.62, metalness: 0, side: DoubleSide });
    const N = 210;
    const feuilles = new InstancedMesh(feuille(), vert, N);
    const m = new Matrix4();
    const q = new Quaternion();
    const teinte = new Color();
    for (let i = 0; i < N; i += 1) {
        const a = i * 2.39996;
        const r = 0.3 + 3.6 * Math.sqrt((i % 130) / 130);
        q.setFromEuler(new Euler((hasard() - 0.5) * 0.7, a + (hasard() - 0.5), 0.25 + hasard() * 0.75, 'YXZ'));
        const e = 0.75 + hasard() * 0.6;
        const fondu = i < 130 ? 0 : 0.75; // dernière couche : plus basse et plus sombre, elle ferme le fond
        m.compose(new Vector3(Math.cos(a) * r, -1.0 - 0.16 * r + hasard() * 0.6 - fondu, -Math.sin(a) * r - 0.4), q, new Vector3(e, e, e));
        feuilles.setMatrixAt(i, m);
        feuilles.setColorAt(i, teinte.setScalar(i < 130 ? 0.55 + hasard() * 0.6 : 0.3 + hasard() * 0.25));
    }
    feuilles.receiveShadow = true;
    feuilles.castShadow = true;
    groupe.add(feuilles);

    // étamines : filets fins et anthères dorées, serrés au coeur de la fleur principale
    const profil = [[0.004, 0], [0.004, 0.2], [0.012, 0.215], [0.015, 0.25], [0.01, 0.285], [0, 0.295]].map(([x, y]) => new Vector2(x, y));
    const M = 90;
    const etamines = new InstancedMesh(new LatheGeometry(profil, 6), new MeshStandardMaterial({ color: couleurs.or, emissive: couleurs.or, emissiveIntensity: 0.28, roughness: 0.6 }), M);
    for (let i = 0; i < M; i += 1) {
        const a = i * 2.39996;
        const r = 0.15 * Math.sqrt(i / M);
        q.setFromEuler(new Euler(0, -a, -r * 3.4 + (hasard() - 0.5) * 0.25, 'YXZ'));
        m.compose(new Vector3(Math.cos(a) * r, 0.12, Math.sin(a) * r), q, new Vector3(1, 0.85 + hasard() * 0.45, 1));
        etamines.setMatrixAt(i, pose(0, 0, 0, 1, 0.42, -0.1, 0.4, 0).matrice.multiply(m));
    }
    etamines.receiveShadow = true;
    groupe.add(etamines);
    return { groupe, regler: (v) => { uniformes.uOuverture.value = v; } };
}

function eclairer(scene, couleurs, leger) {
    scene.add(new HemisphereLight(couleurs.ciel, couleurs.sol, 1.7));
    const jour = new DirectionalLight(couleurs.jour, 2.9);
    jour.position.set(-3.6, 5.2, 2.2);
    jour.castShadow = true;
    jour.shadow.mapSize.setScalar(leger ? 768 : 1024);
    jour.shadow.radius = 4;
    jour.shadow.bias = -0.008;
    Object.assign(jour.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 1, far: 12 });
    const contre = new DirectionalLight(couleurs.contre, 0.8);
    contre.position.set(3, 2.4, -4);
    scene.add(jour, contre);
}

const bloc = document.querySelector('[data-piece]');
const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const tactile = window.matchMedia('(pointer: coarse)').matches;
const ceder = () => new Promise((suite) => { setTimeout(suite, 0); });
const borne = (v) => Math.min(1, Math.max(0, v));
let renduEnCours = null;

/** Couleur du thème (OKLCH) lue en sRGB ; « reglage » en tire une nuance de même famille ; la couleur de repli sert sans oklch(from). */
function nuance(nom, reglage, repli) {
    const toile = document.createElement('canvas');
    toile.width = 1;
    toile.height = 1;
    const ctx = toile.getContext('2d', { willReadFrequently: true });
    const jeton = getComputedStyle(bloc).getPropertyValue(nom).trim();
    ctx.fillStyle = repli;
    ctx.fillStyle = reglage ? `oklch(from ${jeton} ${reglage})` : jeton;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
    return new Color().setRGB(r / 255, g / 255, b / 255, SRGBColorSpace);
}

async function monter() {
    const secours = bloc.querySelector('.piece-secours');
    const conteneur = document.createElement('div');
    conteneur.className = 'piece-signature';
    const toile = document.createElement('canvas');
    toile.className = 'piece-signature-toile';
    toile.setAttribute('role', 'img');
    toile.setAttribute('aria-label', 'Une pivoine rose vue de près, du bouton serré à la pleine fleur');

    const rendu = new WebGLRenderer({ canvas: toile, antialias: true, alpha: true });
    renduEnCours = rendu;
    rendu.outputColorSpace = SRGBColorSpace;
    rendu.toneMapping = NeutralToneMapping;
    rendu.shadowMap.enabled = true;
    rendu.shadowMap.type = PCFShadowMap;
    rendu.debug.checkShaderErrors = false;
    const densite = Math.min(window.devicePixelRatio, tactile ? 1.5 : 2);
    rendu.setPixelRatio(densite);

    const fond = nuance('--color-bg', '', 'rgb(28 20 17)');
    const couleurs = {
        pale: nuance('--color-primary', '0.92 0.04 calc(h + 24)', 'rgb(251 219 230)'),
        vif: nuance('--color-primary', '0.75 0.125 calc(h + 22)', 'rgb(232 143 182)'),
        pied: nuance('--color-primary', '0.56 0.16 calc(h + 24)', 'rgb(184 70 124)'),
        feuille: nuance('--color-accent', '0.4 0.06 calc(h + 12)', 'rgb(52 82 56)'),
        or: nuance('--color-primary', '0.88 0.15 90', 'rgb(246 208 84)'),
        ciel: nuance('--color-text-main', '0.97 0.015 h', 'rgb(255 244 240)'),
        sol: nuance('--color-primary', '0.6 0.11 calc(h + 15)', 'rgb(160 96 132)'),
        jour: nuance('--color-text-main', '0.98 0.02 h', 'rgb(255 246 238)'),
        contre: nuance('--color-primary', '0.82 0.09 calc(h - 20)', 'rgb(217 182 255)'),
    };
    const scene = new Scene();
    scene.background = fond;
    scene.fog = new Fog(fond, 5.2, 9.5);
    eclairer(scene, couleurs, tactile);
    await ceder();
    const { groupe, regler } = bouquet(couleurs, { leger: tactile });
    scene.add(groupe);
    const camera = new PerspectiveCamera(30, 1, 0.5, 30);

    const tailler = (l, h) => {
        if (!(l > 0 && h > 0)) return;
        rendu.setSize(Math.round(l), Math.round(h), false);
        camera.aspect = l / h;
        camera.updateProjectionMatrix();
    };
    // le regard recule à mesure que la fleur s'ouvre : elle remplit toujours le cadre
    const poser = (v) => {
        regler(v);
        const d = mele(3, 5, v ** 0.8);
        camera.position.set(0, 0.35 + d * 0.56, d * 0.83);
        camera.lookAt(0, mele(0.42, 0.3, v), 0);
    };

    let valeur = 0;
    let visee = 0;
    let marche = 0;
    const dessiner = () => { poser(valeur); rendu.render(scene, camera); };
    const avancer = () => {
        marche = 0;
        const ecart = visee - valeur;
        valeur = reduit || Math.abs(ecart) < 0.0015 ? visee : valeur + ecart * 0.075;
        dessiner();
        if (valeur !== visee) marche = requestAnimationFrame(avancer);
    };
    const aller = (v) => {
        visee = borne(v);
        if (!marche) marche = requestAnimationFrame(avancer);
    };

    // glisser horizontal sur la fleur : elle s'ouvre sous la main, puis rejoint la case la plus proche ; la page défile toujours
    const boutons = [...bloc.querySelectorAll('[data-reglage="1"] input')];
    const etats = [...bloc.querySelectorAll('[data-piece-etapes] > li')].map((li) => Number(li.dataset.seuil) / 100);
    const proche = (v) => etats.reduce((m, e, i) => (Math.abs(e - v) < Math.abs(etats[m] - v) ? i : m), 0);
    let tire = null;
    const choisir = (i) => {
        if (!boutons[i] || boutons[i].checked) return;
        boutons[i].checked = true;
        boutons[i].dispatchEvent(new Event('change', { bubbles: true }));
    };
    bloc.addEventListener('piece:reglage', (e) => { if (!tire) aller(Number(e.detail?.valeur ?? 0)); });
    toile.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        tire = { x: e.clientX, v: visee };
        toile.setPointerCapture(e.pointerId);
    });
    toile.addEventListener('pointermove', (e) => {
        if (!tire) return;
        aller(tire.v + (e.clientX - tire.x) / (toile.clientWidth * (toile.clientWidth > 1024 ? 0.45 : 0.8)));
        choisir(proche(visee));
    });
    const lacher = () => {
        if (!tire) return;
        tire = null;
        aller(etats[proche(visee)]);
    };
    ['pointerup', 'pointercancel'].forEach((nom) => toile.addEventListener(nom, lacher));

    // cases « images » (D-562) : la même scène peint la vue de chaque case, une à la fois ; la page garde la main entre deux
    const vues = [...bloc.querySelectorAll('.piece-case-vue')];
    const peindreVues = async () => {
        for (const [i, vue] of vues.entries()) {
            await ceder();
            rendu.setPixelRatio(2);
            tailler(vue.clientWidth, vue.clientHeight);
            poser(etats[i]);
            rendu.render(scene, camera);
            vue.width = toile.width;
            vue.height = toile.height;
            vue.getContext('2d').drawImage(toile, 0, 0);
            rendu.setPixelRatio(densite);
            tailler(toile.clientWidth, toile.clientHeight);
            dessiner();
        }
    };
    let largeurVues = 0;
    let attenteVues = 0;
    new ResizeObserver(([entree]) => {
        tailler(entree.contentRect.width, entree.contentRect.height);
        dessiner();
        // au doigt, la barre du navigateur ne change que la hauteur : les vues restent
        if (!largeurVues || toile.clientWidth === largeurVues) return;
        largeurVues = toile.clientWidth;
        clearTimeout(attenteVues);
        attenteVues = setTimeout(peindreVues, 160);
    }).observe(toile);
    toile.addEventListener('webglcontextlost', () => {
        if (marche) cancelAnimationFrame(marche);
        if (secours) conteneur.replaceWith(secours);
        bloc.dataset.signature = 'secours';
    });

    poser(0);
    await ceder();
    await rendu.compileAsync(scene, camera);
    await ceder();
    conteneur.append(toile);
    if (secours) secours.replaceWith(conteneur);
    else bloc.prepend(conteneur);
    tailler(toile.clientWidth, toile.clientHeight);
    dessiner();
    await peindreVues();
    largeurVues = toile.clientWidth;
    bloc.dataset.signature = 'prete';
}

if (bloc) {
    monter().catch(() => {
        if (renduEnCours) renduEnCours.dispose();
        bloc.dataset.signature = 'secours';
    });
}

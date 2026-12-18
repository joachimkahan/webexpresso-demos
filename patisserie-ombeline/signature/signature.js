/**
 * Signature de la Pâtisserie Ombeline : un entremets glacé miroir dont on tire une part. Le cadran du socle (piece:reglage) sort
 * la part au premier cran, puis la vue descend la tranche couche par couche : glaçage, mousse, insert de cerise, croustillant,
 * biscuit ; la couche de l'étape reste nette, les autres se voilent un peu. Forme construite par le code d'après des images
 * d'étude Nano Banana 3 (signature/nano/) : flanc, dessus et tranche en sont tirés (media/). Aucun rendu au repos : une image
 * par geste, suivi amorti coupé en mouvement réduit.
 */
import {
    AlwaysStencilFunc, BackSide, CanvasTexture, CatmullRomCurve3, CircleGeometry, Color, CylinderGeometry, DirectionalLight,
    DoubleSide, EqualStencilFunc, FrontSide, Group, HemisphereLight, InstancedMesh, Mesh, Object3D, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, MirroredRepeatWrapping,
    PerspectiveCamera, PlaneGeometry, PMREMGenerator, ReplaceStencilOp, Scene, SphereGeometry, SRGBColorSpace, TextureLoader, TubeGeometry,
    Vector3, Vector4, WebGLRenderer, BoxGeometry,
} from '../js/vendor/three/three.module.js';

const bloc = document.querySelector('[data-piece]');
const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const ceder = () => new Promise((suite) => { setTimeout(suite, 0); });
let renduEnCours = null;

/* Mesures relevées sur les images d'étude : rayon 1, hauteur 0,722 (tranche de 638 px pour 883 px de rayon) */
const R = 1;
const H = 0.722;
const DEMI_PART = 0.78; // demi-angle de la part tirée (89° en tout)
/* Couches, en hauteur relative de la tranche (0 au pied du biscuit, 1 au haut du glaçage) ; la mousse a deux bandes */
const BANDES = [
    [0.931, 1.0, 2, 2],
    [0.719, 0.931, 0.328, 0.453],
    [0.453, 0.719, 2, 2],
    [0.21, 0.328, 2, 2],
    [0.0, 0.21, 2, 2],
];
/* Vue à chaque cran du cadran : hauteur visée, élévation, azimut de la caméra, largeur cadrée */
const VUES = [
    { y: 0.34, el: 0.42, az: 0, large: 2.9, r: 0 },
    { y: 0.44, el: 0.32, az: -0.22, large: 2.62, r: 0.24 },
    { y: 0.4, el: 0.27, az: -0.26, large: 2.52, r: 0.28 },
    { y: 0.34, el: 0.22, az: -0.28, large: 2.48, r: 0.3 },
    { y: 0.3, el: 0.18, az: -0.3, large: 2.48, r: 0.3 },
];
const CERISES = [[0.2, -0.3], [0.41, -0.2], [0.33, -0.47], [0.54, -0.42], [0.1, -0.52]];
/* Éclats de pistache relevés sur l'image du dessus (preparer.py) : x et z sur le disque de rayon 1, taille relative */
const ECLATS = [[0.421,-0.731,0.0355],[0.245,-0.735,0.0202],[0.212,-0.68,0.0561],[0.521,-0.622,0.0452],[0.391,-0.627,0.0397],[0.298,-0.627,0.0186],[0.44,-0.577,0.0291],[0.506,-0.565,0.0134],[0.375,-0.525,0.0593],[0.475,-0.56,0.0101],[0.181,-0.554,0.0205],[0.551,-0.558,0.0081],[0.491,-0.54,0.0233],[0.442,-0.54,0.0208],[0.425,-0.528,0.0107],[0.517,-0.526,0.012],[0.496,-0.492,0.0139],[0.528,-0.456,0.0498],[0.389,-0.416,0.0368],[0.523,-0.418,0.0217],[0.652,-0.406,0.0293],[0.736,-0.389,0.0595],[0.315,-0.392,0.0186],[0.612,-0.371,0.0281],[0.502,-0.37,0.0085],[0.586,-0.349,0.0246],[0.582,-0.283,0.0259],[0.628,-0.253,0.0245],[0.679,-0.224,0.0647],[0.552,-0.166,0.0383],[0.779,-0.18,0.011],[0.628,-0.134,0.056],[0.732,-0.085,0.0146],[0.512,-0.031,0.0284],[0.714,-0.033,0.0302],[0.818,0.027,0.0221],[0.753,0.07,0.0578],[0.67,0.117,0.0613],[0.871,0.11,0.0243],[0.725,0.168,0.0237],[0.67,0.183,0.0175],[0.686,0.194,0.0147],[0.672,0.21,0.0216],[0.755,0.223,0.0116],[0.709,0.229,0.0217],[0.523,0.236,0.0217],[0.684,0.284,0.0514],[0.816,0.303,0.0122],[0.585,0.336,0.0224],[0.765,0.375,0.033],[0.472,0.4,0.0397],[0.49,0.472,0.013],[0.627,0.482,0.0271],[0.533,0.502,0.0445],[0.483,0.494,0.0156],[0.38,0.524,0.0681],[0.29,0.536,0.0205],[0.559,0.564,0.0205],[0.343,0.568,0.009],[0.469,0.671,0.015],[0.291,0.703,0.0096]];

function jeton(nom) {
    const toile = document.createElement('canvas');
    toile.width = 1;
    toile.height = 1;
    const ctx = toile.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = getComputedStyle(bloc).getPropertyValue(nom).trim() || 'oklch(0.6 0 0)';
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
    return new Color().setRGB(r / 255, g / 255, b / 255, SRGBColorSpace);
}

function ombreContact(encre) {
    const toile = document.createElement('canvas');
    toile.width = 128;
    toile.height = 128;
    const ctx = toile.getContext('2d');
    const degrade = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    const [r, v, b] = [encre.r, encre.g, encre.b].map((c) => Math.round(c * 255));
    degrade.addColorStop(0, `rgb(${r} ${v} ${b} / 0.45)`);
    degrade.addColorStop(0.55, `rgb(${r} ${v} ${b} / 0.16)`);
    degrade.addColorStop(1, `rgb(${r} ${v} ${b} / 0)`);
    ctx.fillStyle = degrade;
    ctx.fillRect(0, 0, 128, 128);
    const tache = new Mesh(new PlaneGeometry(2.9, 2.9), new MeshBasicMaterial({ map: new CanvasTexture(toile), transparent: true, depthWrite: false }));
    tache.rotation.x = -Math.PI / 2;
    return tache;
}

/* Hasard reproductible : le décor est le même à chaque visite */
function hasard(graine) {
    let s = graine >>> 0;
    return () => {
        s = (s + 0x6d2b79f5) >>> 0;
        let t = s;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/* Queue : verte, brune aux deux bouts (u suit la queue, du fruit vers le haut) */
function queueCerise() {
    const toile = document.createElement('canvas');
    toile.width = 128;
    toile.height = 16;
    const ctx = toile.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 128, 0);
    g.addColorStop(0, 'rgb(66 50 26)');
    g.addColorStop(0.05, 'rgb(92 96 40)');
    g.addColorStop(0.45, 'rgb(118 134 70)');
    g.addColorStop(0.86, 'rgb(104 110 52)');
    g.addColorStop(0.94, 'rgb(130 100 56)');
    g.addColorStop(1, 'rgb(96 66 36)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 16);
    const alea = hasard(11);
    for (let i = 0; i < 22; i++) { // fibres en long, plus sombres ou plus claires
        ctx.fillStyle = alea() < 0.6 ? 'rgb(40 34 10 / 0.16)' : 'rgb(200 210 150 / 0.12)';
        ctx.fillRect(alea() * 40, Math.floor(alea() * 16), 40 + alea() * 90, 1);
    }
    const t = new CanvasTexture(toile);
    t.colorSpace = SRGBColorSpace;
    return t;
}

/* Ombre douce d'un fruit posé sur le glaçage */
function ombreTache(encre) {
    const toile = document.createElement('canvas');
    toile.width = 64;
    toile.height = 64;
    const ctx = toile.getContext('2d');
    const [r, v, b] = [encre.r, encre.g, encre.b].map((c) => Math.round(Math.min(1, c) * 255));
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, `rgb(${r} ${v} ${b} / 0.9)`);
    g.addColorStop(0.14, `rgb(${r} ${v} ${b} / 0.62)`);
    g.addColorStop(0.4, `rgb(${r} ${v} ${b} / 0.22)`);
    g.addColorStop(1, `rgb(${r} ${v} ${b} / 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    const t = new CanvasTexture(toile);
    t.colorSpace = SRGBColorSpace;
    return new MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
}

/* Éclats de pistache : les seize morceaux photographiés de la planche (pistache.webp, d'après Nano Banana), montrés tels quels,
   chacun face à l'œil et un peu enfoncé dans le glaçage, comme posé ; un morceau irrégulier se lit de même sous tous les angles */
function formesPistache() {
    const formes = [];
    for (let k = 0; k < 16; k++) {
        const forme = new PlaneGeometry(1, 1);
        forme.translate(0, 0.32, 0);
        const uv = forme.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, ((k % 4) + uv.getX(i)) / 4, (3 - Math.floor(k / 4) + uv.getY(i)) / 4);
        formes.push(forme);
    }
    return formes;
}

function matierePistache(planche) {
    const m = new MeshBasicMaterial({ map: planche, alphaTest: 0.12, color: new Color(0.86, 0.86, 0.84) });
    m.onBeforeCompile = (shader) => { // la case reste face à la caméra, à la taille du morceau
        shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `
            vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
            mvPosition.xy += transformed.xy * length(instanceMatrix[0].xyz);
            gl_Position = projectionMatrix * mvPosition;`);
    };
    return m;
}

function eclatsPistache(liste, graine, formes, matiere, tache) {
    const alea = hasard(graine * 101);
    const pion = new Object3D();
    const groupes = formes.map(() => []);
    const ombres = new InstancedMesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), tache, liste.length);
    liste.forEach(([x, z, taille], i) => {
        const s = Math.min(0.08, Math.max(0.026, taille * 1.5)) * (0.85 + alea() * 0.3);
        pion.position.set(x * R, H, z * R);
        pion.rotation.set(0, 0, 0);
        pion.scale.setScalar(s);
        pion.updateMatrix();
        groupes[Math.floor(alea() * formes.length)].push(pion.matrix.clone());
        pion.position.set(x * R + s * 0.12, H + 0.0015, z * R + s * 0.08);
        pion.scale.setScalar(s * 1.25);
        pion.updateMatrix();
        ombres.setMatrixAt(i, pion.matrix);
    });
    return [ombres, ...groupes.flatMap((matrices, k) => {
        if (!matrices.length) return [];
        const morceaux = new InstancedMesh(formes[k], matiere, matrices.length);
        morceaux.renderOrder = -1;
        matrices.forEach((m, i) => morceaux.setMatrixAt(i, m));
        return [morceaux];
    })];
}

function environnement(pmrem, ciel, panneau, taille = 256) {
    const decor = new Scene();
    decor.add(new Mesh(new SphereGeometry(10, 24, 16), new MeshBasicMaterial({ color: ciel, side: BackSide })));
    const clair = new MeshBasicMaterial({ color: panneau });
    const haut = new Mesh(new BoxGeometry(7, 0.2, 3), clair);
    haut.position.set(-1, 7, 2);
    const cote = new Mesh(new BoxGeometry(0.2, 4, 6), clair);
    cote.position.set(-8, 3, 2);
    decor.add(haut, cote);
    return pmrem.fromScene(decor, 0.03, 0.1, 100, { size: taille }).texture;
}

/* Flanc : la texture couvre 90° autour de la face (u de 0 à 1), répétée en miroir sur le tour */
function flanc(debut, longueur) {
    const g = new CylinderGeometry(R, R, H, 160, 1, true, debut, longueur);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, (debut + uv.getX(i) * longueur) / (Math.PI / 2) + 0.5);
    g.translate(0, H / 2, 0);
    return g;
}

/* Dessus : secteur du disque ; CircleGeometry est dans le plan XY, couché ici (azimut = θ + 90°) */
function dessus(debut, longueur) {
    const g = new CircleGeometry(R, 160, debut - Math.PI / 2, longueur);
    g.rotateX(-Math.PI / 2);
    g.translate(0, H, 0);
    return g;
}

/* Tranche d'un côté de la part : du centre au bord (droite), du bord au centre (gauche) */
function tranche(droite) {
    const g = new PlaneGeometry(R, H);
    g.translate(droite ? R / 2 : -R / 2, H / 2, 0);
    g.rotateY(droite ? DEMI_PART - Math.PI / 2 : Math.PI / 2 - DEMI_PART);
    return g;
}

/* Voile des couches hors de l'étape : un mélange léger vers le fond de page, en fin de calcul */
function voiler(materiau, reglages) {
    materiau.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, reglages);
        shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', '#include <common>\nuniform vec4 uBandes;\nuniform float uVoile;\nuniform vec3 uPapier;')
            .replace('#include <tonemapping_fragment>', `
                float h = vMapUv.y;
                float dans = max(smoothstep(uBandes.x - 0.008, uBandes.x + 0.004, h) * (1.0 - smoothstep(uBandes.y - 0.004, uBandes.y + 0.008, h)),
                                 smoothstep(uBandes.z - 0.008, uBandes.z + 0.004, h) * (1.0 - smoothstep(uBandes.w - 0.004, uBandes.w + 0.008, h)));
                gl_FragColor.rgb = mix(gl_FragColor.rgb, uPapier, uVoile * (1.0 - dans));
                #include <tonemapping_fragment>`);
    };
}

async function monter() {
    const secours = bloc.querySelector('.piece-secours');
    const cadre = secours ? secours.getBoundingClientRect() : null;
    const repli = secours ? secours.querySelector('img') : null;
    const rapport = cadre && cadre.height > 0 ? cadre.width / cadre.height
        : (repli && repli.height > 0 ? repli.width / repli.height : 1.5);
    const conteneur = document.createElement('div');
    conteneur.className = 'piece-signature';
    conteneur.style.setProperty('--piece-rapport', String(rapport));

    const toile = document.createElement('canvas');
    toile.className = 'piece-signature-toile';
    toile.setAttribute('role', 'img');
    toile.setAttribute('aria-label', 'Entremets glacé miroir dont on tire une part : glaçage, mousse, insert de cerise, croustillant et biscuit');

    const chargeur = new TextureLoader();
    const lire = (nom) => chargeur.loadAsync(new URL(`./media/${nom}.webp`, import.meta.url).href).then((t) => {
        t.colorSpace = SRGBColorSpace;
        t.anisotropy = 4;
        return t;
    });
    const [texFlanc, texDessus, texDroite, texGauche, texPeau, texPistache] = await Promise.all(
        ['flanc', 'dessus', 'coupe-droite', 'coupe-gauche', 'peau-cerise', 'pistache'].map(lire));
    texFlanc.wrapS = MirroredRepeatWrapping;

    const rendu = new WebGLRenderer({ canvas: toile, antialias: true, alpha: true, stencil: true });
    renduEnCours = rendu;
    rendu.outputColorSpace = SRGBColorSpace;
    rendu.setPixelRatio(Math.min(window.devicePixelRatio, navigator.maxTouchPoints > 0 ? 1.5 : 2));

    const scene = new Scene();
    const camera = new PerspectiveCamera(26, rapport, 0.1, 40);

    const papier = jeton('--color-bg');
    const encre = jeton('--color-text-main');
    const chaud = jeton('--color-surface-warm');

    // lumière douce venue du haut à gauche, comme sur les images d'étude ; la photo porte déjà l'essentiel du modelé
    scene.add(new HemisphereLight(papier, encre.clone().lerp(papier, 0.45), 0.55));
    const lampe = new DirectionalLight(new Color(1, 0.97, 0.93), 1.15);
    lampe.position.set(-2.6, 3.6, 3.2);
    const contre = new DirectionalLight(papier, 0.5);
    contre.position.set(2.5, 2.2, -2);
    scene.add(lampe, contre);
    const pmrem = new PMREMGenerator(rendu); // un seul générateur pour les deux décors : ses calculs ne se préparent qu'une fois
    scene.environment = environnement(pmrem, chaud.clone().lerp(papier, 0.5), new Color(1, 0.98, 0.96));
    scene.environmentIntensity = 0.35;
    await ceder();

    const blanc = new Color(1, 1, 1);
    const glace = (map, emissif) => new MeshPhysicalMaterial({
        map, emissive: blanc, emissiveMap: map, emissiveIntensity: emissif, roughness: 0.32, metalness: 0,
        clearcoat: 0.6, clearcoatRoughness: 0.06, envMapIntensity: 0.45,
    });
    const matFlanc = glace(texFlanc, 0.5);
    const matDessus = glace(texDessus, 0.55);
    // le dessus marque au pochoir ce qu'il montre : le reflet des cerises ne se dessine que là
    Object.assign(matDessus, { stencilWrite: true, stencilRef: 1, stencilFunc: AlwaysStencilFunc, stencilZPass: ReplaceStencilOp });
    const reglages = { uBandes: { value: new Vector4(...BANDES[0]) }, uVoile: { value: 0 }, uPapier: { value: papier.clone() } };
    const coupe = (map, cote) => {
        const m = new MeshStandardMaterial({
            map, emissive: blanc, emissiveMap: map, emissiveIntensity: 0.62, roughness: 0.95, metalness: 0,
            alphaTest: 0.5, side: cote,
        });
        voiler(m, reglages);
        return m;
    };

    // le gâteau privé de sa part, puis la part elle-même ; leurs tranches sont les deux faces du même plan de coupe
    const reste = new Group();
    reste.add(new Mesh(flanc(DEMI_PART, Math.PI * 2 - DEMI_PART * 2), matFlanc));
    reste.add(new Mesh(dessus(DEMI_PART, Math.PI * 2 - DEMI_PART * 2), matDessus));
    reste.add(new Mesh(tranche(true), coupe(texDroite, FrontSide)));
    reste.add(new Mesh(tranche(false), coupe(texGauche, FrontSide)));
    const part = new Group();
    part.add(new Mesh(flanc(-DEMI_PART, DEMI_PART * 2), matFlanc));
    part.add(new Mesh(dessus(-DEMI_PART, DEMI_PART * 2), matDessus));
    part.add(new Mesh(tranche(true), coupe(texDroite, BackSide)));
    part.add(new Mesh(tranche(false), coupe(texGauche, BackSide)));

    // décor : cerises glacées groupées au fond à droite, queues réunies deux à deux (d'après face.jpg : rouge sombre qui fonce
    // vers le bas, reflets larges et doux, creux marqué à la queue, une ombre là où elles touchent le glaçage)
    const cerisier = new MeshPhysicalMaterial({
        map: texPeau, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.1, envMapIntensity: 1,
    });
    // studio à part pour les fruits : fond sombre et deux fenêtres claires, des reflets nets sur un rouge profond
    cerisier.envMap = environnement(pmrem, encre.clone().lerp(new Color(0.12, 0.004, 0.01), 0.5).multiplyScalar(0.7), new Color(2.4, 2.3, 2.2), 64);
    pmrem.dispose();
    const tigeMat = new MeshStandardMaterial({ map: queueCerise(), roughness: 0.55 });
    const noeudMat = new MeshStandardMaterial({ color: new Color().setRGB(0.5, 0.36, 0.2, SRGBColorSpace), roughness: 0.85 });
    const boule = new SphereGeometry(0.105, 48, 32);
    const pos = boule.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        const y = pos.getY(i);
        const d2 = x * x + z * z;
        const large = 1 + 0.08 * (y / 0.105); // un peu plus large aux épaules qu'au pied
        const creux = y > 0 ? 0.03 * Math.exp(-d2 / (0.034 * 0.034)) : 0;
        const pointe = y < 0 ? 0.005 * Math.exp(-d2 / (0.018 * 0.018)) : 0;
        pos.setXYZ(i, x * large, y * 0.9 - creux - pointe, z * large);
    }
    boule.computeVertexNormals();
    const tache = ombreTache(encre.clone().convertLinearToSRGB());
    const sommets = [];
    const fruits = new Group();
    CERISES.forEach(([x, z], i) => {
        const k = 0.95 + 0.09 * ((i * 0.618) % 1); // fruits de tailles un peu différentes
        const c = new Mesh(boule, cerisier);
        c.scale.setScalar(k);
        c.position.set(x, H + 0.088 * k, z);
        c.rotation.set(0.12 * Math.sin(i * 2.1), i * 1.3, 0.1 * Math.cos(i * 1.7));
        fruits.add(c);
        const pose = new Mesh(new PlaneGeometry(0.3, 0.3), tache);
        pose.rotation.x = -Math.PI / 2;
        pose.position.set(x + 0.008, H + 0.002, z + 0.006);
        reste.add(pose);
        const paire = Math.floor(i / 2);
        if (!sommets[paire]) {
            sommets[paire] = new Vector3(x + 0.08 - paire * 0.06, H + 0.4 - paire * 0.03, z + 0.05);
            const noeud = new Mesh(new SphereGeometry(0.0075, 12, 8), noeudMat);
            noeud.scale.set(1, 1.7, 1);
            noeud.position.copy(sommets[paire]);
            fruits.add(noeud);
        }
        const haut = sommets[paire];
        const courbe = new CatmullRomCurve3([
            new Vector3(x, H + 0.15 * k, z), new Vector3(x + (haut.x - x) * 0.18, H + 0.26, z + (haut.z - z) * 0.15), haut,
        ]);
        fruits.add(new Mesh(new TubeGeometry(courbe, 24, 0.0048, 8, false), tigeMat));
    });
    // le glaçage miroir reflète les fruits : leur image renversée sous le plan du dessus, fondue, limitée au glaçage visible ;
    // fruits et éclats se dessinent avant le glaçage, pour que le pochoir s'arrête à leur contour
    const reflet = fruits.clone();
    reflet.scale.y = -1;
    reflet.position.y = 2 * H;
    const copies = new Map();
    reflet.traverse((o) => {
        if (!o.isMesh) return;
        if (!copies.has(o.material)) {
            const m = Object.assign(o.material.clone(), {
                transparent: true, opacity: 0.15, depthTest: false, depthWrite: false,
                stencilWrite: true, stencilRef: 1, stencilFunc: EqualStencilFunc,
            });
            m.onBeforeCompile = (shader) => { // fort au contact, effacé à quelques millimètres sous le plan du glaçage
                shader.vertexShader = shader.vertexShader
                    .replace('#include <common>', '#include <common>\nvarying float vProfond;')
                    .replace('#include <project_vertex>', `#include <project_vertex>\nvProfond = ${H.toFixed(3)} - (modelMatrix * vec4(transformed, 1.0)).y;`);
                shader.fragmentShader = shader.fragmentShader
                    .replace('#include <common>', '#include <common>\nvarying float vProfond;')
                    .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a *= exp(-max(vProfond, 0.0) / 0.06);');
            };
            copies.set(o.material, m);
        }
        o.material = copies.get(o.material);
    });
    fruits.traverse((o) => { o.renderOrder = -1; });
    reste.add(fruits, reflet);

    // pistache concassée, en relief, à la place des éclats de l'image du dessus (relevés par preparer.py) ; ceux qui tombent
    // sur la part partent avec elle
    const surPart = ([x, z]) => Math.abs(Math.atan2(x, z)) < DEMI_PART;
    const libres = ECLATS.filter(([x, z]) => CERISES.every(([cx, cz]) => Math.hypot(x - cx, z - cz) > 0.12));
    const formes = formesPistache();
    const matPistache = matierePistache(texPistache);
    reste.add(...eclatsPistache(libres.filter((e) => !surPart(e)), 1, formes, matPistache, tache));
    part.add(...eclatsPistache(libres.filter(surPart), 2, formes, matPistache, tache));
    const carton = new Mesh(new CylinderGeometry(1.07, 1.07, 0.018, 128), new MeshStandardMaterial({
        color: new Color().setRGB(0.8, 0.68, 0.46, SRGBColorSpace), roughness: 0.38, metalness: 0.55,
    }));
    carton.position.y = -0.009;
    // le gâteau tourne sur son carton sous une lumière fixe : glisser dessus le fait tourner, comme sur une tournette
    const plat = new Group();
    plat.add(reste, part, carton);
    scene.add(plat);
    const ombre = ombreContact(encre.clone().convertLinearToSRGB());
    ombre.position.y = -0.02;
    scene.add(ombre);

    let largeur = 0;
    let hauteur = 0;
    const etat = { v: 0, tour: 0 };
    const cible = { v: 0, act: 0, tour: 0 };
    const lisser = (t) => t * t * (3 - 2 * t);
    const vue = (v) => {
        const u = Math.min(4, v * 5);
        const i = Math.min(3, Math.floor(u));
        const t = lisser(u - i);
        const a = VUES[i];
        const b = VUES[i + 1];
        const m = (k) => a[k] + (b[k] - a[k]) * t;
        return { y: m('y'), el: m('el'), az: m('az'), large: m('large'), r: m('r') };
    };
    const poser = () => {
        const s = lisser(Math.min(1, etat.v * 5));
        // la part glisse vers l'avant et vers la droite, puis sort du cadre
        // la part se dégage vers l'avant, puis glisse sur la droite et sort du cadre : on l'a servie
        const avant = lisser(Math.min(1, s / 0.4));
        const cote = lisser(Math.max(0, (s - 0.15) / 0.85));
        part.position.set(cote * 3.4, 0, avant * 0.62 + cote * 0.25);
        part.visible = cote < 0.999;
        plat.rotation.y = etat.tour;
        reglages.uVoile.value = 0.15 * s;
        reglages.uBandes.value.set(...BANDES[cible.act]);
        const p = vue(etat.v);
        // point visé : sur la tranche de droite, à mi-rayon, à la hauteur de la couche
        const cx = Math.sin(DEMI_PART) * p.r;
        const cz = Math.cos(DEMI_PART) * p.r;
        const large = camera.aspect >= 1.2 ? p.large : p.large + (1.2 - camera.aspect) * 1.6;
        const demiH = Math.tan((camera.fov * Math.PI) / 360) * camera.aspect;
        const dist = large / 2 / demiH;
        camera.position.set(
            cx + Math.sin(p.az) * Math.cos(p.el) * dist,
            p.y + Math.sin(p.el) * dist,
            cz + Math.cos(p.az) * Math.cos(p.el) * dist,
        );
        camera.lookAt(cx, p.y, cz);
        camera.updateProjectionMatrix();
    };
    const tailler = (w, h) => {
        if (w > 0 && h > 0 && (w !== largeur || h !== hauteur)) {
            largeur = w;
            hauteur = h;
            rendu.setSize(Math.round(w), Math.round(h), false);
            camera.aspect = w / h;
        }
    };
    const dessiner = () => {
        poser();
        rendu.render(scene, camera);
    };

    let image = 0;
    const suivre = () => {
        image = 0;
        let encore = false;
        const ecart = cible.v - etat.v;
        if (reduit || Math.abs(ecart) < 0.0006) etat.v = cible.v;
        else { etat.v += ecart * 0.14; encore = true; }
        // sous le doigt, le gâteau suit au plus près ; relâché, il finit son mouvement en douceur
        const ecartTour = cible.tour - etat.tour;
        if (reduit || Math.abs(ecartTour) < 0.0005) etat.tour = cible.tour;
        else { etat.tour += ecartTour * (tenu ? 0.35 : 0.12); encore = true; }
        dessiner();
        if (encore) image = requestAnimationFrame(suivre);
    };
    const demander = () => { if (!image) image = requestAnimationFrame(suivre); };

    bloc.addEventListener('piece:reglage', (e) => {
        cible.v = Math.min(1, Math.max(0, Number(e.detail?.valeur ?? 0)));
        cible.act = Math.min(4, Math.floor(cible.v * 5 + 0.0001));
        // le cadran montre la coupe : le gâteau revient face à elle par le plus court chemin
        cible.tour = Math.round(etat.tour / (Math.PI * 2)) * Math.PI * 2;
        demander();
    });

    // glisser sur le gâteau le fait tourner ; au doigt, seul le glisser horizontal est pris (touch-action: pan-y, la page défile)
    let tenu = null;
    toile.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        tenu = { id: e.pointerId, x: e.clientX, depart: cible.tour };
        toile.setPointerCapture(e.pointerId);
        toile.toggleAttribute('data-tourne', true);
    });
    toile.addEventListener('pointermove', (e) => {
        if (!tenu || e.pointerId !== tenu.id) return;
        cible.tour = tenu.depart + ((e.clientX - tenu.x) / Math.max(1, largeur)) * Math.PI * 1.6;
        demander();
    });
    const lacher = (e) => {
        if (!tenu || e.pointerId !== tenu.id) return;
        tenu = null;
        toile.removeAttribute('data-tourne');
        demander();
    };
    toile.addEventListener('pointerup', lacher);
    toile.addEventListener('pointercancel', lacher);

    new ResizeObserver(([entree]) => {
        tailler(entree.contentRect.width, entree.contentRect.height);
        dessiner();
    }).observe(toile);

    toile.addEventListener('webglcontextlost', () => {
        if (image) cancelAnimationFrame(image);
        if (secours) conteneur.replaceWith(secours);
        bloc.dataset.signature = 'secours';
    });

    poser();
    await rendu.compileAsync(scene, camera);
    await ceder();
    conteneur.append(toile);
    if (secours) secours.replaceWith(conteneur);
    else bloc.prepend(conteneur);
    const { width, height } = toile.getBoundingClientRect();
    tailler(width, height);
    dessiner();
    bloc.dataset.signature = 'prete';
}

if (bloc) {
    monter().catch(() => {
        if (renduEnCours) renduEnCours.dispose();
        bloc.dataset.signature = 'secours';
    });
}

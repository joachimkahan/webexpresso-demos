/**
 * Signature de la Pâtisserie Ombeline : un entremets glacé miroir dont on tire une part. Le cadran du socle (piece:reglage) sort
 * la part au premier cran, puis la vue descend la tranche couche par couche : glaçage, mousse, insert de cerise, croustillant,
 * biscuit ; la couche de l'étape reste nette, les autres se voilent un peu. Forme construite par le code d'après des images
 * d'étude Nano Banana 3 (signature/nano/) : flanc, dessus et tranche en sont tirés (media/). Aucun rendu au repos : une image
 * par geste, suivi amorti coupé en mouvement réduit.
 */
import {
    BackSide, CanvasTexture, CatmullRomCurve3, CircleGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide, FrontSide,
    Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, MirroredRepeatWrapping,
    PerspectiveCamera, PlaneGeometry, PMREMGenerator, Scene, SphereGeometry, SRGBColorSpace, TextureLoader, TubeGeometry,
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

function environnement(rendu, ciel, panneau) {
    const decor = new Scene();
    decor.add(new Mesh(new SphereGeometry(10, 24, 16), new MeshBasicMaterial({ color: ciel, side: BackSide })));
    const clair = new MeshBasicMaterial({ color: panneau });
    const haut = new Mesh(new BoxGeometry(7, 0.2, 3), clair);
    haut.position.set(-1, 7, 2);
    const cote = new Mesh(new BoxGeometry(0.2, 4, 6), clair);
    cote.position.set(-8, 3, 2);
    decor.add(haut, cote);
    const pmrem = new PMREMGenerator(rendu);
    const cible = pmrem.fromScene(decor, 0.03);
    pmrem.dispose();
    return cible.texture;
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
    const [texFlanc, texDessus, texDroite, texGauche] = await Promise.all(['flanc', 'dessus', 'coupe-droite', 'coupe-gauche'].map(lire));
    texFlanc.wrapS = MirroredRepeatWrapping;

    const rendu = new WebGLRenderer({ canvas: toile, antialias: true, alpha: true });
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
    scene.environment = environnement(rendu, chaud.clone().lerp(papier, 0.5), new Color(1, 0.98, 0.96));
    scene.environmentIntensity = 0.35;
    await ceder();

    const blanc = new Color(1, 1, 1);
    const glace = (map, emissif) => new MeshPhysicalMaterial({
        map, emissive: blanc, emissiveMap: map, emissiveIntensity: emissif, roughness: 0.32, metalness: 0,
        clearcoat: 0.6, clearcoatRoughness: 0.06, envMapIntensity: 0.45,
    });
    const matFlanc = glace(texFlanc, 0.5);
    const matDessus = glace(texDessus, 0.55);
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

    // décor : cerises glacées groupées au fond à droite, queues réunies deux à deux
    const cerisier = new MeshPhysicalMaterial({
        color: new Color().setRGB(0.42, 0.02, 0.05, SRGBColorSpace), roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1,
    });
    const tigeMat = new MeshStandardMaterial({ color: new Color().setRGB(0.42, 0.5, 0.22, SRGBColorSpace), roughness: 0.75 });
    const boule = new SphereGeometry(0.105, 40, 28);
    const pos = boule.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        const y = pos.getY(i);
        const creux = y > 0 ? 0.035 * Math.exp(-((x * x + z * z) / (0.03 * 0.03))) : 0;
        pos.setY(i, y * 0.93 - creux);
    }
    boule.computeVertexNormals();
    const sommets = [];
    CERISES.forEach(([x, z], i) => {
        const c = new Mesh(boule, cerisier);
        c.position.set(x, H + 0.092, z);
        c.rotation.y = i * 1.3;
        reste.add(c);
        const paire = Math.floor(i / 2);
        if (!sommets[paire]) sommets[paire] = new Vector3(x + 0.08 - paire * 0.06, H + 0.4 - paire * 0.03, z + 0.05);
        const haut = sommets[paire];
        const courbe = new CatmullRomCurve3([
            new Vector3(x, H + 0.16, z), new Vector3(x + (haut.x - x) * 0.25, H + 0.3, z + (haut.z - z) * 0.2), haut,
        ]);
        reste.add(new Mesh(new TubeGeometry(courbe, 16, 0.0055, 6, false), tigeMat));
    });
    scene.add(reste, part);

    const carton = new Mesh(new CylinderGeometry(1.07, 1.07, 0.018, 128), new MeshStandardMaterial({
        color: new Color().setRGB(0.8, 0.68, 0.46, SRGBColorSpace), roughness: 0.38, metalness: 0.55,
    }));
    carton.position.y = -0.009;
    scene.add(carton);
    const ombre = ombreContact(encre.clone().convertLinearToSRGB());
    ombre.position.y = -0.02;
    scene.add(ombre);

    let largeur = 0;
    let hauteur = 0;
    const etat = { v: 0 };
    const cible = { v: 0, act: 0 };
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
        const ecart = cible.v - etat.v;
        let encore = false;
        if (reduit || Math.abs(ecart) < 0.0006) etat.v = cible.v;
        else { etat.v += ecart * 0.14; encore = true; }
        dessiner();
        if (encore) image = requestAnimationFrame(suivre);
    };
    const demander = () => { if (!image) image = requestAnimationFrame(suivre); };

    bloc.addEventListener('piece:reglage', (e) => {
        cible.v = Math.min(1, Math.max(0, Number(e.detail?.valeur ?? 0)));
        cible.act = Math.min(4, Math.floor(cible.v * 5 + 0.0001));
        demander();
    });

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

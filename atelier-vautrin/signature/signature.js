/**
 * Signature de l'Atelier Vautrin (test_17), famille « objet 3D éclaté », d'après M21-012 Hairline Exploded (carnet), portée en 3D.
 * Un couteau de poche pliant à ressort, modélisé dans Blender d'après des images d'étude (media/couteau.glb, 18 pièces nommées), posé seul
 * sur le plateau de l'établi. Le cadran du cartel (événement piece:reglage, 0 à 1) ouvre la lame, puis écarte les plaquettes, les platines,
 * enfin le ressort et les rivets. Un ressort amorti mène la pièce vers la valeur du cadran ; en mouvement réduit, elle y va d'un coup.
 * Le visiteur peut aussi tourner le couteau au glisser (lacet ; inclinaison à la souris seulement). Dessin au geste, aucune boucle au repos.
 */
import {
    Box3, CanvasTexture, Color, DirectionalLight, EquirectangularReflectionMapping, Group, HemisphereLight, Mesh, MeshStandardMaterial,
    PCFShadowMap, PerspectiveCamera, PlaneGeometry, RepeatWrapping, Scene, SRGBColorSpace, Vector3, WebGLRenderer,
} from '../js/vendor/three/three.module.js';
import { GLTFLoader } from '../js/vendor/three/addons/loaders/GLTFLoader.js';

const bloc = document.querySelector('[data-piece]');
const reduit = window.matchMedia('(prefers-reduced-motion: reduce)');
const ceder = () => new Promise((suite) => { setTimeout(suite, 0); });
const borne = (x) => Math.min(1, Math.max(0, x));
const lerp = (a, b, x) => a + (b - a) * x;
const rampe = (t, a, b) => {
    const x = borne((t - a) / (b - a));
    return x * x * (3 - 2 * x);
};
let renduEnCours = null;

/** Couleur d'un jeton du thème (OKLCH) relue en sRGB par un canevas d'un pixel : three.js ne lit pas l'OKLCH. */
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

const css = (c) => `#${c.getHexString(SRGBColorSpace)}`;

/** Acier brossé : des traits de lime d'un pixel, dans un seul sens, qui se raccordent d'un bord à l'autre. */
function acierBrosse(base) {
    const toile = document.createElement('canvas');
    toile.width = 1024;
    toile.height = 512;
    const ctx = toile.getContext('2d');
    ctx.fillStyle = css(base);
    ctx.fillRect(0, 0, 1024, 512);
    let graine = 29;
    const hasard = () => {
        graine = (graine * 16807) % 2147483647;
        return graine / 2147483647;
    };
    for (let i = 0; i < 2600; i += 1) {
        const x = hasard() * 1024;
        const y = Math.floor(hasard() * 512);
        const l = 120 + hasard() * 620;
        ctx.fillStyle = hasard() > 0.5 ? `rgb(255 255 255 / ${0.02 + hasard() * 0.07})` : `rgb(0 0 0 / ${0.03 + hasard() * 0.1})`;
        ctx.fillRect(x, y, l, 1);
        ctx.fillRect(x - 1024, y, l, 1);
    }
    const texture = new CanvasTexture(toile);
    texture.colorSpace = SRGBColorSpace;
    texture.wrapS = RepeatWrapping;
    texture.wrapT = RepeatWrapping;
    return texture;
}

/** Reflets de l'atelier : une petite vue panoramique peinte (verrière à gauche, rampe au plafond, mur sombre), 256 × 128 px. Sans elle,
    l'acier et le laiton n'ont rien à renvoyer. */
function reflets(violet) {
    const toile = document.createElement('canvas');
    toile.width = 256;
    toile.height = 128;
    const ctx = toile.getContext('2d');
    const ciel = ctx.createLinearGradient(0, 0, 0, 128);
    ciel.addColorStop(0, '#5d616d');
    ciel.addColorStop(0.5, '#25262d');
    ciel.addColorStop(1, '#0c0c10');
    ctx.fillStyle = ciel;
    ctx.fillRect(0, 0, 256, 128);
    ctx.filter = 'blur(3px)';
    ctx.fillStyle = '#fffaf0';
    ctx.fillRect(20, 18, 46, 34);
    ctx.fillRect(112, 6, 70, 9);
    ctx.fillStyle = css(violet.clone().lerp(new Color(1, 1, 1), 0.45));
    ctx.fillRect(204, 30, 26, 22);
    const texture = new CanvasTexture(toile);
    texture.colorSpace = SRGBColorSpace;
    texture.mapping = EquirectangularReflectionMapping;
    return texture;
}

const LONGUEUR_CM = 19.71; // longueur du couteau ouvert dans le modèle
const FERMETURE = (175 * Math.PI) / 180; // angle de la lame fermée
const ECHELLE = 1.83 / LONGUEUR_CM; // l'unité de la scène : le manche mesure 1,83
const PIECES = /^(lame|ressort|platine|mitre|plaquette|rivet|entretoise)/;

/** Regroupe les pièces nommées du modèle, chacune dans son groupe, remises à l'échelle et pivotées autour de rivet_0 (l'axe de la lame). */
function preparerCouteau(objet) {
    objet.updateMatrixWorld(true);
    objet.traverse((o) => {
        if (o.isMesh) {
            o.castShadow = true;
            o.receiveShadow = true;
        }
    });
    const nommes = [];
    objet.traverse((o) => {
        if (PIECES.test(o.name) && !nommes.some((p) => p === o.parent)) nommes.push(o);
    });
    const pivot = new Box3().setFromObject(nommes.find((o) => o.name === 'rivet_0')).getCenter(new Vector3());
    const taille = new Box3().setFromObject(objet).getSize(new Vector3());
    const ech = LONGUEUR_CM / taille.x;
    const couteau = new Group();
    const base = new Group();
    base.scale.setScalar(ech);
    couteau.add(base);
    const pieces = {};
    nommes.forEach((o) => {
        const g = new Group();
        base.add(g);
        const m = o.matrixWorld.clone();
        g.add(o);
        m.decompose(o.position, o.quaternion, o.scale);
        o.position.sub(pivot);
        pieces[o.name] = g;
    });
    // coins de la boîte de chaque maillage, pour le cadrage
    const coins = [];
    objet.updateMatrixWorld(true);
    nommes.forEach((o) => o.traverse((m) => {
        if (!m.isMesh) return;
        m.geometry.computeBoundingBox();
        const { min: a, max: z } = m.geometry.boundingBox;
        for (const x of [a.x, z.x]) for (const y of [a.y, z.y]) for (const k of [a.z, z.z]) coins.push([m, new Vector3(x, y, k)]);
    }));
    couteau.scale.setScalar(ECHELLE);
    const ecartement = (nom) => (/^(plaquette|mitre)/.test(nom) ? 1 : /^platine/.test(nom) ? 2 : 3); // l'étape qui écarte la pièce
    /** t de 0 à 1 : lame, puis plaquettes, platines, ressort et rivets. Renvoie la hauteur dont le couteau se soulève. */
    const poser = (t) => {
        const etapes = [rampe(t, 0.25, 0.5), rampe(t, 0.5, 0.75), rampe(t, 0.75, 1)];
        if (pieces.lame) pieces.lame.rotation.z = -(1 - rampe(t, 0, 0.25)) * FERMETURE;
        for (const [nom, g] of Object.entries(pieces)) {
            const e = etapes[ecartement(nom) - 1];
            const sens = /_d$/.test(nom) ? -1 : /_g$/.test(nom) ? 1 : 0; // _g : dessus, _d : dessous
            const d = /^platine/.test(nom) ? 1.7 : /^(mitre|plaquette)/.test(nom) ? 3.1 : nom.endsWith('_g') ? 4.5 : 3.1;
            g.position.z = ((sens * d + (/^rivet_\d$/.test(nom) ? 5.1 : 0)) * e) / ech;
            if (nom === 'ressort') g.position.y = (0.5 * etapes[2]) / ech;
            if (nom === 'lame') {
                g.position.x = (1.2 * etapes[2]) / ech;
                g.position.y = (-0.3 * etapes[2]) / ech;
            }
        }
        return 3.2 * etapes[0] * ECHELLE;
    };
    return { couteau, poser, coins, pieces };
}

async function monter() {
    const secours = bloc.querySelector('.piece-secours');
    const cadre = secours.getBoundingClientRect();
    const repli = secours.querySelector('img');
    const rapport = cadre.height > 0 ? cadre.width / cadre.height : (repli.width / repli.height || 4 / 3);
    const conteneur = document.createElement('div');
    conteneur.className = 'piece-signature';

    const toile = document.createElement('canvas');
    toile.className = 'piece-signature-toile';
    toile.setAttribute('role', 'img');
    toile.setAttribute('aria-label', 'Couteau de poche pliant posé sur l\'établi, démonté pièce par pièce');

    const rendu = new WebGLRenderer({ canvas: toile, antialias: true, alpha: true });
    renduEnCours = rendu;
    rendu.outputColorSpace = SRGBColorSpace;
    rendu.setPixelRatio(Math.min(window.devicePixelRatio, navigator.maxTouchPoints > 0 ? 1.5 : 2));
    rendu.shadowMap.enabled = true;
    rendu.shadowMap.type = PCFShadowMap;

    // dans une section sombre, le fond et l'encre du thème s'échangent : on garde le clair et le foncé, quel que soit le ton
    const clarte = (c) => c.r * 0.3 + c.g * 0.59 + c.b * 0.11;
    const [encre, fond] = [jeton('--color-bg'), jeton('--color-text-main')].sort((a, b) => clarte(a) - clarte(b));
    const violet = jeton('--color-primary');
    const paille = jeton('--color-accent');
    const gris = jeton('--color-surface-warm');
    const acierTeinte = fond.clone().lerp(encre, 0.42);

    const scene = new Scene();
    const camera = new PerspectiveCamera(30, rapport, 0.1, 40);
    scene.background = new Color(0x0d0d13);
    scene.add(new HemisphereLight(new Color(0xaeb4c8), new Color(0x0d0d13), 0.75));
    const lumiere = new DirectionalLight(new Color(1, 0.97, 0.93), 4.6);
    lumiere.position.set(-3.4, 3.6, 2.4);
    lumiere.castShadow = true;
    lumiere.shadow.mapSize.set(2048, 2048);
    Object.assign(lumiere.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 });
    lumiere.shadow.bias = -0.0006;
    lumiere.shadow.normalBias = 0.02;
    lumiere.shadow.radius = 4;
    scene.add(lumiere);
    const contre = new DirectionalLight(new Color(0.75, 0.8, 1).lerp(violet, 0.3), 1.9);
    contre.position.set(3.4, 2.2, -3.6);
    scene.add(contre);

    const { scene: modele } = await new GLTFLoader().loadAsync(new URL('./media/couteau.glb', import.meta.url).href);
    const { couteau, poser: poserPieces, coins } = preparerCouteau(modele);
    const posee = new Group();
    couteau.rotation.x = -Math.PI / 2; // à plat : l'épaisseur monte, le dos s'éloigne, la lame s'ouvre vers le visiteur
    posee.add(couteau);
    scene.add(posee);
    poserPieces(0);
    scene.updateMatrixWorld(true);
    const repos = -new Box3().setFromObject(couteau).min.y + 0.002; // fermé, le couteau touche le plateau
    const etat = { lacet: 0.3, incline: 0 };

    // le plateau de l'établi : acier brossé, qui remplit tout le cadre
    const carte = acierBrosse(fond.clone().lerp(encre, 0.64));
    carte.repeat.set(22, 33);
    carte.anisotropy = rendu.capabilities.getMaxAnisotropy();
    const etabli = new Mesh(
        new PlaneGeometry(80, 60),
        new MeshStandardMaterial({ map: carte, roughness: 0.48, metalness: 0.45 }),
    );
    etabli.rotation.set(-Math.PI / 2, 0, 0.32); // les traits filent en biais, derrière le couteau
    etabli.position.set(0, -0.002, -0.4);
    etabli.receiveShadow = true;
    etabli.renderOrder = -1;
    scene.add(etabli);
    await ceder();

    // grand écran : la fiche occupe la gauche, le couteau se compose à droite du centre
    let ample = false;
    let largeurVue = 0;

    // cadrage : la caméra recule et se centre juste assez pour que toutes les pièces tiennent, à chaque étape et sous chaque angle
    const tanDemi = Math.tan((camera.fov * Math.PI) / 360);
    const vers = new Vector3();
    const droite = new Vector3();
    const dessus = new Vector3();
    const vise = new Vector3();
    const point = new Vector3();
    const cadrer = (t) => {
        const eclat = rampe(t, 0.25, 1);
        const site = Math.min(1.1, lerp(0.86, 0.62, eclat) + etat.incline); // la vue s'abaisse à mesure que les couches s'écartent
        vers.set(Math.sin(etat.lacet) * Math.cos(site), Math.sin(site), Math.cos(etat.lacet) * Math.cos(site));
        droite.set(Math.cos(etat.lacet), 0, -Math.sin(etat.lacet));
        dessus.crossVectors(vers, droite);
        scene.updateMatrixWorld(true);
        const b = [1e9, -1e9, 1e9, -1e9];
        let pres = -1e9;
        for (const [maillage, coin] of coins) {
            point.copy(coin).applyMatrix4(maillage.matrixWorld);
            const u = point.dot(droite);
            const k = point.dot(dessus);
            b[0] = Math.min(b[0], u);
            b[1] = Math.max(b[1], u);
            b[2] = Math.min(b[2], k);
            b[3] = Math.max(b[3], k);
            pres = Math.max(pres, point.dot(vers));
        }
        const largeur = (b[1] - b[0]) * 1.1;
        const haut = (b[3] - b[2]) * 1.12 + 0.08;
        const distance = Math.max(haut, largeur / (camera.aspect * (ample ? lerp(0.57, 0.5, rampe(t, 0, 0.25)) : 0.94))) / (2 * tanDemi);
        vise.set(0, 0, 0).addScaledVector(droite, (b[0] + b[1]) / 2).addScaledVector(dessus, (b[2] + b[3]) / 2 - 0.02)
            .addScaledVector(vers, pres * 0.6);
        camera.position.copy(vise).addScaledVector(vers, distance);
        camera.lookAt(vise);
    };

    let hauteurVue = 0;
    let valeur = 0;
    const tailler = (width, height) => {
        if (width > 0 && height > 0 && (width !== largeurVue || height !== hauteurVue)) {
            largeurVue = width;
            hauteurVue = height;
            rendu.setSize(Math.round(width), Math.round(height), false);
            camera.aspect = width / height;
            ample = window.innerWidth >= 1025;
            if (ample) camera.setViewOffset(width, height, -0.2 * width, 0, width, height);
            else camera.clearViewOffset();
            camera.updateProjectionMatrix();
        }
    };
    const dessiner = () => {
        posee.position.y = repos + poserPieces(valeur);
        cadrer(valeur);
        rendu.render(scene, camera);
    };

    // ressort amorti vers la valeur du cadran (raideur 170, amortissement 26 : arrêt sans rebond), coupé en mouvement réduit
    let visee = 0;
    let vitesse = 0;
    let demande = 0;
    let avant = 0;
    const pas = (maintenant) => {
        // le temps réel écoulé, découpé en pas de 1/60 s : sur une machine lente, le ressort garde sa durée au lieu de ralentir
        let reste = Math.min(0.25, Math.max(0.001, (maintenant - avant) / 1000));
        avant = maintenant;
        while (reste > 0) {
            const dt = Math.min(reste, 1 / 60);
            vitesse += (170 * (visee - valeur) - 26 * vitesse) * dt;
            valeur += vitesse * dt;
            reste -= dt;
        }
        if (Math.abs(visee - valeur) < 0.0005 && Math.abs(vitesse) < 0.002) {
            valeur = visee;
            vitesse = 0;
            demande = 0;
        } else {
            demande = requestAnimationFrame(pas);
        }
        dessiner();
    };
    bloc.addEventListener('piece:reglage', (e) => {
        visee = borne(Number(e.detail?.valeur ?? 0));
        if (reduit.matches) {
            if (demande) cancelAnimationFrame(demande);
            demande = 0;
            vitesse = 0;
            valeur = visee;
            dessiner();
            return;
        }
        if (!demande) {
            avant = performance.now();
            demande = requestAnimationFrame(pas);
        }
    });

    // geste direct : glisser sur le couteau le tourne (lacet limité ; inclinaison à la souris seulement) ; au doigt, seul le glisser horizontal
    // compte (touch-action: pan-y), la page défile toujours. Un seul dessin par image, et seulement pendant le geste ; aucun élan.
    let x0 = null;
    let y0 = 0;
    let dessinGeste = 0;
    const redessiner = () => {
        if (dessinGeste || demande) return; // le ressort dessine déjà
        dessinGeste = requestAnimationFrame(() => {
            dessinGeste = 0;
            dessiner();
        });
    };
    toile.addEventListener('pointerdown', (ev) => {
        if (ev.pointerType === 'mouse' && ev.button !== 0) return;
        x0 = ev.clientX;
        y0 = ev.clientY;
        toile.setPointerCapture(ev.pointerId);
        toile.dataset.saisi = '';
    });
    toile.addEventListener('pointermove', (ev) => {
        if (x0 === null) return;
        etat.lacet = Math.max(-1.3, Math.min(1.3, etat.lacet - (ev.clientX - x0) / 260));
        if (ev.pointerType === 'mouse') etat.incline = Math.max(-0.45, Math.min(0.2, etat.incline + (ev.clientY - y0) / 260));
        x0 = ev.clientX;
        y0 = ev.clientY;
        redessiner();
    });
    for (const nom of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        toile.addEventListener(nom, () => {
            x0 = null;
            delete toile.dataset.saisi;
        });
    }

    new ResizeObserver(([entree]) => {
        tailler(entree.contentRect.width, entree.contentRect.height);
        dessiner();
    }).observe(toile);

    toile.addEventListener('webglcontextlost', () => {
        if (demande) cancelAnimationFrame(demande);
        if (dessinGeste) cancelAnimationFrame(dessinGeste);
        demande = 0;
        conteneur.replaceWith(secours);
        bloc.dataset.signature = 'secours';
    });

    // matières préparées par la carte graphique en tâche de fond, l'image de secours encore à l'écran : compilées au premier dessin,
    // elles bloquaient la page un demi-seconde au téléphone (mesure du 18/12/2026, D-600)
    posee.position.y = repos + poserPieces(valeur);
    await rendu.compileAsync(scene, camera);
    conteneur.append(toile);
    secours.replaceWith(conteneur);
    const { width, height } = toile.getBoundingClientRect();
    tailler(width, height);
    dessiner();
    bloc.dataset.signature = 'prete';
    // les reflets viennent après la première image : ils changent les matières, préparées de nouveau en tâche de fond
    const poserReflets = async () => {
        scene.environment = reflets(violet);
        scene.environmentIntensity = 0.9;
        await rendu.compileAsync(scene, camera);
        dessiner();
    };
    if ('requestIdleCallback' in window) requestIdleCallback(poserReflets, { timeout: 1500 });
    else setTimeout(poserReflets, 200);
}

if (bloc) {
    monter().catch(() => {
        if (renduEnCours) renduEnCours.dispose();
        bloc.dataset.signature = 'secours';
    });
}

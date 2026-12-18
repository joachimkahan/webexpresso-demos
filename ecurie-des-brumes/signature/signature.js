/**
 * signature.js de l'Écurie des Brumes : la piste de sable en lumière rasante, matière 3D éclairée (Iso Fader M21-001 réécrit).
 * Le sol est un plan dont le relief vient d'un canevas dessiné par le code (grain de sable, empreintes de sabots ferrés en creux,
 * bords soulevés) lu comme bump par une lumière basse. Les cases du socle (piece:reglage, 0 à 1) changent d'allure : le sol
 * se fond dans celui qui porte le tracé réel du pas (quatre temps), du trot (diagonales) et du galop (trois temps, suspension). Le glisser
 * horizontal fait tourner la lumière. Aucune boucle au repos : rendu au montage, au redimensionnement, au glisser et pendant le
 * changement d'allure seulement ; en mouvement réduit l'allure change d'un coup. Aucun média : tout est dessiné par le code.
 */
import {
    Color, DirectionalLight, Fog, HemisphereLight, Mesh, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Scene, SRGBColorSpace,
    CanvasTexture, LinearFilter, WebGLRenderer,
} from '../js/vendor/three/three.module.js';

const bloc = document.querySelector('[data-piece]');
const K = navigator.maxTouchPoints > 0 ? 1 : 1.5; // le dessin est écrit en 1 024 x 512, le canevas est une fois et demie plus fin à la souris
const LARGEUR = 1024 * K;
const HAUTEUR = 512 * K;
const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let renduEnCours = null;

/** Allures : phases d'appui [postérieur gauche, antérieur gauche, postérieur droit, antérieur droit] sur une foulée, foulée en pixels, décalage des postérieurs (le postérieur se pose près de la trace de l'antérieur du même côté, un peu devant au pas, dessus au trot ; au galop, quatre empreintes groupées puis le vide de la suspension). */
const ALLURES = [
    { phases: [0, 0.25, 0.5, 0.75], foulee: 118, hind: 0.3 },
    { phases: [0, 0.5, 0.5, 0], foulee: 190, hind: 0.48 },
    { phases: [0, 0.24, 0.1, 0.35], foulee: 300, hind: 0 },
];

/** Couleur d'un jeton du thème (OKLCH) convertie en sRGB par un canevas d'un pixel : three.js ne lit pas l'OKLCH. */
function jeton(nom) {
    const toile = document.createElement('canvas');
    toile.width = 1;
    toile.height = 1;
    const ctx = toile.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = getComputedStyle(bloc).getPropertyValue(nom).trim() || 'oklch(0.6 0 0)';
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
    return new Color(r / 255, g / 255, b / 255).convertSRGBToLinear();
}

const ceder = () => new Promise((resolve) => setTimeout(resolve, 0));

function graine(n) {
    let a = n >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** Le sable nu : grain, cailloux, traces de herse, plages d'humidité (dessiné une seule fois, en gris, lu comme couleur et comme relief). */
function dessinerSable() {
    const toile = document.createElement('canvas');
    toile.width = LARGEUR;
    toile.height = HAUTEUR;
    const c = toile.getContext('2d');
    c.scale(K, K);
    const hasard = graine(30);
    c.fillStyle = 'rgb(150,150,150)';
    c.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 9; i += 1) {
        const x = hasard() * 1024;
        const y = hasard() * 512;
        const g = c.createRadialGradient(x, y, 0, x, y, 120 + hasard() * 160);
        const v = hasard() < 0.5 ? '70,70,70' : '215,215,215';
        g.addColorStop(0, `rgba(${v},0.22)`);
        g.addColorStop(1, `rgba(${v},0)`);
        c.fillStyle = g;
        c.fillRect(0, 0, 1024, 512);
    }
    // traces de herse : sillons fins parallèles à la piste
    for (let y = 3; y < 512; y += 9 + Math.floor(hasard() * 5)) {
        c.strokeStyle = `rgba(40,40,40,${0.03 + hasard() * 0.05})`;
        c.lineWidth = 1.2;
        c.beginPath();
        c.moveTo(0, y);
        for (let x = 0; x <= 1024; x += 64) c.lineTo(x, y + Math.sin(x * 0.011 + y) * 5);
        c.stroke();
        c.strokeStyle = `rgba(235,235,235,${0.02 + hasard() * 0.04})`;
        c.beginPath();
        c.moveTo(0, y + 2);
        for (let x = 0; x <= 1024; x += 64) c.lineTo(x, y + 2 + Math.sin(x * 0.011 + y) * 5);
        c.stroke();
    }
    for (let i = 0; i < 30000; i += 1) {
        const v = 95 + Math.floor(hasard() * 130);
        c.fillStyle = `rgba(${v},${v},${v},${0.35 + hasard() * 0.4})`;
        const t = hasard() < 0.92 ? 1 : 2;
        c.fillRect(hasard() * 1024, hasard() * 512, t, t);
    }
    for (let i = 0; i < 90; i += 1) {
        const x = hasard() * 1024;
        const y = hasard() * 512;
        const r = 0.8 + hasard() * 1.9;
        c.fillStyle = 'rgba(25,25,25,0.32)';
        c.beginPath();
        c.arc(x + 1.3, y + 1.3, r, 0, Math.PI * 2);
        c.fill();
        const pv = 205 + Math.floor(hasard() * 40);
        c.fillStyle = `rgba(${pv},${pv},${pv},0.9)`;
        c.beginPath();
        c.arc(x, y, r, 0, Math.PI * 2);
        c.fill();
    }
    return toile;
}

/** Une empreinte de sabot : deux petits dessins préparés une fois (le relief et le voile d'humidité), posés ensuite autant de fois qu'il faut. Le sabot pointe vers +x. */
const PS = 0.3;
function contour(c, rx, ry) {
    c.moveTo(-rx * 0.78, -ry * 0.55);
    c.bezierCurveTo(-rx * 0.2, -ry * 1.12, rx * 0.8, -ry * 0.95, rx * 1.02, 0);
    c.bezierCurveTo(rx * 0.8, ry * 0.95, -rx * 0.2, ry * 1.12, -rx * 0.78, ry * 0.55);
    c.bezierCurveTo(-rx * 0.62, ry * 0.2, -rx * 0.62, -ry * 0.2, -rx * 0.78, -ry * 0.55);
    c.closePath();
}

const sprites = {};
function sprite(postérieur, voile) {
    const cle = `${postérieur ? 'p' : 'a'}${voile ? 'v' : 'r'}`;
    if (sprites[cle]) return sprites[cle];
    const T = 140;
    const s = document.createElement('canvas');
    s.width = T;
    s.height = T;
    const brut = document.createElement('canvas');
    brut.width = T;
    brut.height = T;
    const c = brut.getContext('2d');
    c.translate(T / 2, T / 2);
    c.lineJoin = 'round';
    const rx = postérieur ? 44 : 38;
    const ry = postérieur ? 34 : 38;
    if (voile) {
        c.fillStyle = 'rgba(62,48,38,0.34)';
        c.beginPath();
        contour(c, rx * 1.08, ry * 1.08);
        c.fill();
    } else {
        // bourrelet de sable repoussé tout autour
        c.strokeStyle = 'rgba(245,245,245,0.55)';
        c.lineWidth = 16;
        c.beginPath();
        contour(c, rx * 1.12, ry * 1.12);
        c.stroke();
        // semelle enfoncée
        c.fillStyle = 'rgba(78,78,78,0.92)';
        c.beginPath();
        contour(c, rx * 0.98, ry * 0.98);
        c.fill();
        // fourchette : un coin en léger relief, pointe vers l'avant
        c.fillStyle = 'rgba(190,190,190,0.5)';
        c.beginPath();
        c.moveTo(-rx * 0.55, -ry * 0.3);
        c.lineTo(rx * 0.35, 0);
        c.lineTo(-rx * 0.55, ry * 0.3);
        c.closePath();
        c.fill();
    }
    const cx = s.getContext('2d');
    cx.filter = voile ? 'blur(3px)' : 'blur(1.6px)';
    cx.drawImage(brut, 0, 0);
    sprites[cle] = s;
    return s;
}

function empreinte(cible, x, y, postérieur, angle, lancer, voile) {
    const sp = sprite(postérieur, voile);
    cible.save();
    cible.translate(x, y);
    cible.rotate(angle);
    cible.scale(PS, PS);
    cible.drawImage(sp, -sp.width / 2, -sp.height / 2);
    cible.restore();
    if (!voile && lancer > 0.02 && postérieur) {
        const hasard = graine(Math.floor(x * 7 + y * 3));
        cible.save();
        cible.translate(x, y);
        cible.rotate(angle);
        cible.scale(PS, PS);
        for (let i = 0; i < 9; i += 1) {
            const dx = -44 * 1.1 - hasard() * 110 * lancer;
            const dy = (hasard() - 0.5) * 34 * 2.8;
            const r = 3 + hasard() * 5;
            cible.fillStyle = 'rgba(236,236,236,0.8)';
            cible.beginPath();
            cible.arc(dx, dy, r, 0, Math.PI * 2);
            cible.fill();
        }
        cible.restore();
    }
}

const entre = (a, b, t) => a + (b - a) * t;

async function monter() {
    const secours = bloc.querySelector('.piece-secours');
    const cadre = secours ? secours.getBoundingClientRect() : null;
    const repli = secours ? secours.querySelector('img') : null;
    const rapport = cadre && cadre.height > 0 ? cadre.width / cadre.height
        : (repli && repli.height > 0 ? repli.width / repli.height : 16 / 9);
    const conteneur = document.createElement('div');
    conteneur.className = 'piece-signature';
    const toile = document.createElement('canvas');
    toile.className = 'piece-signature-toile';
    toile.setAttribute('role', 'img');
    toile.setAttribute('aria-label', 'Piste de sable en lumière rasante : les empreintes de sabots ferrés prennent le tracé du pas, du trot ou du galop');

    const rendu = new WebGLRenderer({ canvas: toile, antialias: true, alpha: true });
    renduEnCours = rendu;
    rendu.outputColorSpace = SRGBColorSpace;
    rendu.setPixelRatio(Math.min(window.devicePixelRatio, navigator.maxTouchPoints > 0 ? 1.5 : 2));
    const scene = new Scene();
    const camera = new PerspectiveCamera(34, rapport, 0.1, 40);

    const fond = jeton('--color-bg');
    const clair = jeton('--color-text-main');
    const fauve = jeton('--color-primary');
    scene.fog = new Fog(fond, 4.4, 6.8);
    const sable = fauve.clone().lerp(clair, 0.55);
    const hemi = new HemisphereLight(clair.clone().lerp(fond, 0.35), fond, 0.5);
    scene.add(hemi);
    const soleil = new DirectionalLight(new Color(1, 0.8, 0.56), 11);
    scene.add(soleil);
    scene.add(soleil.target);

    // un sol par allure, dessiné une fois pour toutes ; d'une allure à l'autre, les sols se fondent : rien n'est redessiné pendant le geste
    const sableNu = dessinerSable();
    const geometrie = new PlaneGeometry(12, 6);
    const feuille = () => {
        const f = document.createElement('canvas');
        f.width = LARGEUR;
        f.height = HAUTEUR;
        const c = f.getContext('2d');
        c.setTransform(K, 0, 0, K, 0, 0);
        c.drawImage(sableNu, 0, 0, 1024, 512);
        return [f, c];
    };
    const enTexture = (f) => {
        const t = new CanvasTexture(f);
        t.generateMipmaps = false;
        t.minFilter = LinearFilter;
        return t;
    };
    const cotes = [[-1, true], [-1, false], [1, true], [1, false]];
    const sols = [];
    for (const [rang, { phases, foulee, hind }] of ALLURES.entries()) {
        const [surface, ctx] = feuille();
        const [relief, ctxRelief] = feuille();
        const poses = [];
        for (let n = -2; n * foulee < 720; n += 1) {
            cotes.forEach(([cote, post], k) => {
                const x = 300 + (n + phases[k]) * foulee + (post ? hind * foulee : 0);
                if (x < -50 || x > 1074) return;
                const y = 256 + cote * (post ? 23 : 26) + Math.sin(x * 0.01) * 5;
                const angle = (graine(Math.floor(x + k * 977 + n * 31))() - 0.5) * 0.12;
                poses.push([x, y, post, angle]);
            });
        }
        poses.sort((p, q) => p[1] - q[1]);
        poses.forEach(([x, y, post, angle]) => {
            empreinte(ctx, x, y, post, angle, rang === 2 ? 1 : 0, true);
            empreinte(ctxRelief, x, y, post, angle, rang === 2 ? 1 : 0, false);
        });
        const map = enTexture(surface);
        map.colorSpace = SRGBColorSpace;
        const sol = new Mesh(geometrie, new MeshStandardMaterial({ map, bumpMap: enTexture(relief), bumpScale: 4.5, color: sable, roughness: 0.96, metalness: 0, transparent: rang > 0, depthTest: false }));
        sol.rotation.x = -Math.PI / 2;
        sol.renderOrder = rang;
        scene.add(sol);
        sols.push(sol);
        await ceder();
    }

    const poids = [1, 0, 0]; // part de chaque allure dans l'image
    let allure = 0;
    let azimut = 0.5;
    let image = 0;
    let demande = 0;

    /** Superpose les sols pour que chacun compte exactement pour son poids. */
    const montrer = (w) => {
        sols[1].material.opacity = w[1] / Math.max(1e-4, w[0] + w[1]);
        sols[2].material.opacity = w[2];
        sols.forEach((sol, i) => { sol.visible = i === 0 || w[i] > 0; });
    };
    montrer(poids);

    const placer = () => {
        const az = azimut * Math.PI;
        soleil.position.set(Math.cos(az) * 6 - 0.6, 1.1 + (1 - Math.abs(Math.sin(az))) * 0.35, -Math.sin(az) * 4.5 - 1.2);
        soleil.target.position.set(0, 0, 0);
        // cadre large : vue basse ; cadre carré ou haut : la caméra monte et plonge, une foulée entière reste visible
        const recul = Math.min(2, Math.max(1, 1.6 / camera.aspect));
        const plongee = Math.min(1, (recul - 1) / 0.5);
        const pres = navigator.maxTouchPoints > 0 && !plongee ? 0.82 : recul;
        camera.position.set(-0.3, 3.0 * pres * (1 + 0.08 * plongee), entre(2.5 * Math.min(1, pres), 1.9, plongee));
        camera.lookAt(-0.8, 0, entre(-0.35, -0.1, plongee));
        scene.fog.near = 4.4 * recul * 1.1;
        scene.fog.far = 6.8 * recul * 1.1;
    };

    const tailler = (w, h) => {
        if (w > 0 && h > 0) {
            rendu.setSize(Math.round(w), Math.round(h), false);
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
        }
    };

    const dessiner = () => {
        placer();
        rendu.render(scene, camera);
    };

    const redessiner = () => {
        if (image) return;
        image = requestAnimationFrame(() => {
            image = 0;
            dessiner();
        });
    };

    const glisser = () => {
        demande = 0;
        let bouge = false;
        poids.forEach((p, i) => {
            const vise = i === allure ? 1 : 0;
            poids[i] = Math.abs(vise - p) < 0.004 ? vise : p + (vise - p) * 0.085;
            if (poids[i] !== vise) bouge = true;
        });
        montrer(poids);
        dessiner();
        if (bouge) demande = requestAnimationFrame(glisser);
    };

    bloc.addEventListener('piece:reglage', (e) => {
        allure = Math.round(Math.min(1, Math.max(0, Number(e.detail?.valeur ?? 0))) * 2);
        if (reduit) {
            poids.forEach((p, i) => { poids[i] = i === allure ? 1 : 0; });
            montrer(poids);
            redessiner();
        } else if (!demande) {
            demande = requestAnimationFrame(glisser);
        }
    });

    const actuel = () => poids;
    const poser = (w) => montrer(typeof w === 'number' ? ALLURES.map((x, i) => (i === Math.round(w * 2) ? 1 : 0)) : w);

    // cases « images » (D-562) : la même scène peint la vue de chaque case, une à la fois ; la page garde la main entre deux
    const vues = [...bloc.querySelectorAll('.piece-case-vue')];
    const etats = [...bloc.querySelectorAll('[data-piece-etapes] > li')].map((li) => Number(li.dataset.seuil) / 100);
    const densite = rendu.getPixelRatio();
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
            poser(actuel());
            rendu.render(scene, camera);
        }
    };
    let largeurVues = 0;
    let attenteVues = 0;
    const suivreVues = () => { // au doigt, la barre du navigateur ne change que la hauteur : les vues restent
        if (!largeurVues || toile.clientWidth === largeurVues) return;
        largeurVues = toile.clientWidth;
        clearTimeout(attenteVues);
        attenteVues = setTimeout(peindreVues, 160);
    };

    let tire = false;
    let dernierX = 0;
    toile.addEventListener('pointerdown', (e) => {
        tire = true;
        dernierX = e.clientX;
        if (e.pointerType !== 'mouse') toile.setPointerCapture(e.pointerId);
    });
    toile.addEventListener('pointermove', (e) => {
        if (e.pointerType === 'mouse' && !tire) {
            const r = toile.getBoundingClientRect();
            azimut = 0.34 + ((e.clientX - r.left) / Math.max(1, r.width)) * 0.36;
            redessiner();
            return;
        }
        if (!tire) return;
        azimut = Math.min(0.78, Math.max(0.3, azimut + (e.clientX - dernierX) * 0.0016));
        dernierX = e.clientX;
        redessiner();
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((type) => toile.addEventListener(type, () => { tire = false; }));

    new ResizeObserver(([entree]) => {
        tailler(entree.contentRect.width, entree.contentRect.height);
        dessiner();
        suivreVues();
    }).observe(toile);

    toile.addEventListener('webglcontextlost', () => {
        if (demande) cancelAnimationFrame(demande);
        if (image) cancelAnimationFrame(image);
        if (secours) conteneur.replaceWith(secours);
        bloc.dataset.signature = 'secours';
    });

    for (const { material } of sols) {
        rendu.initTexture(material.map);
        rendu.initTexture(material.bumpMap);
        await ceder();
    }
    montrer([0.4, 0.3, 0.3]); // les trois sols visibles : leurs programmes se préparent avant le premier geste
    await rendu.compileAsync(scene, camera);
    montrer(poids);
    await ceder();
    conteneur.append(toile);
    if (secours) secours.replaceWith(conteneur);
    else bloc.prepend(conteneur);
    const { width, height } = toile.getBoundingClientRect();
    tailler(width, height);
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

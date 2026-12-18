/**
 * Signature de Jardins d'Orsel (test_29) : un jardin type à sa dixième année, sous ses quatre saisons, en calques (D-591).
 * Reprise de l'essai refonte/calques/essais/test_29/nano/ (jardin.js), sans la pousse des années ni aucun geste de la main sur
 * l'image (opérateur, 18/12/2026) : seul le changement de saison reste, tel qu'il a été validé.
 *
 * Chaque saison est une vraie retouche Nano Banana 3 au même cadrage, recalée sur l'été (signature/nano/). La scène ne peint rien :
 *  - d'une saison à l'autre, la nouvelle lumière gagne l'image en biais, depuis la gauche, côté soleil ;
 *  - le titre de la section est dessiné dans le ciel : les couronnes passent devant ses lettres.
 * Contrat du socle (D-562, commande « images ») : le socle écrit les cases et leurs phrases ; la scène écoute piece:reglage
 * { valeur, etape }, peint les vues des cases (canvas.piece-case-vue) et pose data-signature="prete" sur le bloc.
 *  - le premier état est l'image de secours elle-même (même fichier, même cadrage : aucun saut quand la scène prend le relais) ;
 *  - les autres saisons arrivent quand le visiteur approche de leur case ; téléphone : versions réduites (media/petit/) ;
 *  - préparation sans figer la page : images décodées hors de la page, posées une à une, programme attendu en parallèle ;
 *  - rien n'est redessiné au repos, arrêt hors de l'écran ; si l'appareil peine, la scène se dessine moins finement ;
 *  - mouvement réduit : la saison change d'un coup ; sans WebGL2 ou en économie de données, le socle garde l'image de secours.
 */
const bloc = document.querySelector('[data-piece]');
const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const telephone = window.matchMedia('(max-width: 760px)').matches;
const SAISONS = ['printemps', 'ete', 'automne', 'hiver'];
const RATIO = 1.5;  // largeur / hauteur des images
const MUR = 0.365;  // haut du mur du fond (part de la hauteur de l'image) : sous lui, rien ne passe devant le titre
// couronnes des quatre arbres à la dixième année (part de l'image) : haut, gauche, droite
const COURONNES = [[0.235, 0.0477, 0.2272], [0.2524, 0.2898, 0.4509], [0.2374, 0.5533, 0.6823], [0.1208, 0.6974, 0.9971]];
const borne = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

const SOMMETS = `#version 300 es
in vec2 p; out vec2 v;
void main() { v = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAGMENTS = `#version 300 es
precision highp float;
in vec2 v; out vec4 sortie;
uniform sampler2D tY, tO, tBruit, tTitre;
uniform vec4 uVue;      // fx, fy, lw, lh : de l'écran à l'image, même calcul que object-fit: cover de l'image de secours
uniform float uMode, uT, uMur, uTitreA, uDevant;
uniform vec3 uTitreC, uTitreClair;

float hach(vec2 q) { q = fract(q * vec2(123.34, 456.21)); q += dot(q, q + 45.32); return fract(q.x * q.y); }
float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
/* d'une saison à l'autre : la nouvelle lumière arrive par la gauche, côté soleil, sur un front irrégulier */
vec3 saison(vec2 q) {
    float n = texture(tBruit, q * vec2(2.2, 1.5)).r;
    float front = clamp(q.x * 0.5 + q.y * 0.3, 0.0, 1.0) * 0.72 + n * 0.28;
    float w = smoothstep(front - 0.1, front + 0.1, uT * 1.2 - 0.1);
    return mix(texture(tY, q).rgb, texture(tO, q).rgb, w);
}
vec3 etat(vec2 q) { return uMode < 0.5 ? texture(tY, q).rgb : saison(q); }
vec3 apercu(vec2 q) { return uMode < 0.5 ? texture(tY, q).rgb : mix(texture(tY, q).rgb, texture(tO, q).rgb, uT); }

void main() {
    vec2 e = vec2(v.x, 1.0 - v.y);
    vec2 q = clamp(uVue.xy + (e - uVue.xy) * uVue.zw, vec2(0.0005), vec2(0.9995));
    vec3 c = etat(q);
    /* le titre, dans le ciel : une couronne, plus sombre que le ciel qui l'entoure, passe devant ses lettres ; on juge la clarté
       moyenne autour du point, pour qu'un rameau fin ne troue pas les lettres de points clairs */
    float lettres = e.y < 0.5 ? texture(tTitre, vec2(e.x, e.y * 2.0)).r * uTitreA : 0.0;
    if (lettres > 0.002) {
        vec2 px = 3.0 / vec2(textureSize(tY, 0));
        float m = 0.0;
        for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) m += lum(apercu(q + vec2(float(i), float(j)) * px));
        m /= 9.0;
        float ciel = smoothstep(0.52, 0.64, m) * (1.0 - smoothstep(uMur - 0.014, uMur - 0.002, q.y));
        // les couronnes couvriraient le titre : il passe devant elles, à l'encre sur le ciel, clair sur un feuillage sombre
        vec3 encre = mix(uTitreClair, uTitreC, smoothstep(0.4, 0.56, m));
        c = mix(c, encre, lettres * max(ciel, uDevant));
    }
    c += (hach(gl_FragCoord.xy * 0.013) - 0.5) / 255.0;
    sortie = vec4(c, 1.0);
}`;

/** Rend la main à la page entre deux gros morceaux de préparation. */
const souffler = () => new Promise((suite) => {
    if (window.requestIdleCallback) window.requestIdleCallback(suite, { timeout: 200 });
    else setTimeout(suite, 8);
});

/** Attend que l'élément soit à l'écran, ou sur le point d'y entrer : rien n'est chargé avant. */
const approche = (el) => new Promise((suite) => {
    const guet = new IntersectionObserver(([e]) => {
        if (!e.isIntersecting) return;
        guet.disconnect();
        suite();
    }, { rootMargin: '90px' });
    guet.observe(el);
});

/** Ressort à amortissement critique : part doucement, arrive doucement, reprend sans à-coup si le visiteur change d'avis. */
function ressort(e, cible, raideur, dt) {
    const k = Math.exp(-raideur * dt);
    const d = e.x - cible;
    const t = (e.v + raideur * d) * dt;
    e.x = cible + (d + t) * k;
    e.v = (e.v - raideur * t) * k;
    if (Math.abs(e.x - cible) < 0.0012 && Math.abs(e.v) < 0.004) { e.x = cible; e.v = 0; }
}

/** Tuile de bruit doux (le front irrégulier du changement de saison), calculée par tranches. */
async function tuileDeBruit(n = 128) {
    const t = new Float32Array(n * n);
    let graine = 11;
    const hasard = () => { graine = (graine * 16807) % 2147483647; return graine / 2147483647; };
    for (const [pas, poids] of [[32, 0.55], [16, 0.27], [8, 0.13], [4, 0.05]]) {
        await souffler();
        const c = n / pas;
        const g = Float64Array.from({ length: c * c }, hasard);
        const doux = Float64Array.from({ length: pas }, (_, k) => { const x = k / pas; return x * x * (3 - 2 * x); });
        for (let y = 0; y < n; y += 1) {
            const j0 = Math.floor(y / pas) * c; const j1 = (j0 + c) % (c * c); const w = doux[y % pas];
            for (let i = 0, x = 0; i < c; i += 1) {
                const i1 = (i + 1) % c;
                const gauche = g[j0 + i] * (1 - w) + g[j1 + i] * w;
                const droite = g[j0 + i1] * (1 - w) + g[j1 + i1] * w;
                for (let k = 0; k < pas; k += 1, x += 1) t[y * n + x] += poids * (gauche + (droite - gauche) * doux[k]);
            }
        }
    }
    let bas = 1; let haut = 0;
    for (const x of t) { if (x < bas) bas = x; if (x > haut) haut = x; }
    return Uint8Array.from(t, (x) => ((x - bas) / (haut - bas)) * 255);
}

/** Une image du dossier media/, décodée hors du fil de la page. */
const fichiers = new Map();
const recevoir = (url) => {
    if (!fichiers.has(url)) {
        const p = fetch(url).then((r) => { if (!r.ok) throw new Error(`image absente : ${url}`); return r.blob(); });
        p.catch(() => fichiers.delete(url));
        fichiers.set(url, p);
    }
    return fichiers.get(url);
};
const decoder = async (url) => createImageBitmap(await recevoir(url), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
const adresse = (chemin) => new URL(`media/${chemin}`, import.meta.url).href;
const adresseSaison = (i) => adresse(`${telephone ? 'petit/' : ''}${SAISONS[i]}.webp`);

/**
 * La scène : une toile, un programme de rendu, quatre saisons.
 * @param {HTMLCanvasElement} toile
 * @param {{ premiere: ImageBitmap, depart: number, appui: number[] }} o
 */
async function creer(toile, o) {
    const gl = toile.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 indisponible');
    const prog = gl.createProgram();
    const formes = [];
    for (const [type, source] of [[gl.VERTEX_SHADER, SOMMETS], [gl.FRAGMENT_SHADER, FRAGMENTS]]) {
        const sh = gl.createShader(type);
        gl.shaderSource(sh, source);
        gl.compileShader(sh);
        gl.attachShader(prog, sh);
        formes.push(sh);
    }
    gl.linkProgram(prog);
    const grain = tuileDeBruit(); // calculé pendant que la carte graphique prépare le programme
    const apart = gl.getExtension('KHR_parallel_shader_compile');
    if (apart) while (!gl.isContextLost() && !gl.getProgramParameter(prog, apart.COMPLETION_STATUS_KHR)) await new Promise((suite) => { setTimeout(suite, 16); });
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(formes.map((sh) => gl.getShaderInfoLog(sh)).join('\n') || 'carte graphique indisponible');
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const ap = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(ap);
    gl.vertexAttribPointer(ap, 2, gl.FLOAT, false, 0, 0);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);

    const lieux = {};
    const lieu = (nom) => (lieux[nom] ??= gl.getUniformLocation(prog, nom));
    const u = (nom, ...val) => { const a = val.flat(); gl[`uniform${a.length}f`](lieu(nom), ...a); };

    /* ---------- images : chaque saison devient une texture une seule fois ---------- */
    const UNITES = { tY: 0, tO: 1, tBruit: 2, tTitre: 3 };
    for (const [nom, k] of Object.entries(UNITES)) gl.uniform1i(lieu(nom), k);
    const neuve = (repete = false) => {
        const t = gl.createTexture();
        gl.activeTexture(gl.TEXTURE4);
        gl.bindTexture(gl.TEXTURE_2D, t);
        for (const [p, x] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, repete ? gl.REPEAT : gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, repete ? gl.REPEAT : gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, p, x);
        return t;
    };
    const poser = (im) => { const t = neuve(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, im); im.close(); return t; };
    const lier = (nom, t) => { gl.activeTexture(gl.TEXTURE0 + UNITES[nom]); gl.bindTexture(gl.TEXTURE_2D, t); };
    const poses = {};   // saison -> texture posée
    const attentes = {}; // saison -> Promise<texture>
    const tex = (i) => {
        if (!attentes[i]) {
            const p = decoder(adresseSaison(i)).then(async (im) => { await souffler(); return (poses[i] = poser(im)); });
            p.catch(() => { delete attentes[i]; });
            attentes[i] = p;
        }
        return attentes[i];
    };
    poses[o.depart] = poser(o.premiere);
    attentes[o.depart] = Promise.resolve(poses[o.depart]);
    lier('tY', poses[o.depart]);
    lier('tO', poses[o.depart]);
    const texBruit = neuve(true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 128, 128, 0, gl.RED, gl.UNSIGNED_BYTE, await grain);
    lier('tBruit', texBruit);
    const texTitre = neuve();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(1));
    lier('tTitre', texTitre);
    u('uMur', MUR);
    u('uTitreA', 0);

    /* ---------- cadrage : celui de l'image de secours (object-fit: cover, même point d'appui) ---------- */
    let mise = { w: 0, h: 0, d: 0 };
    let vue = [0.5, 0.5, 1, 1];
    let finesse = 1;
    const tailler = (w, h, densite = Math.min(window.devicePixelRatio || 1, 1.5) * finesse) => {
        if (w < 2 || h < 2 || (mise.w === w && mise.h === h && mise.d === densite)) return false;
        mise = { w, h, d: densite };
        toile.width = Math.round(w * densite);
        toile.height = Math.round(h * densite);
        gl.viewport(0, 0, toile.width, toile.height);
        const r = w / h;
        vue = [o.appui[0], o.appui[1], r > RATIO ? 1 : r / RATIO, r > RATIO ? RATIO / r : 1];
        u('uVue', vue);
        return true;
    };

    /* ---------- la saison affichée, le passage en cours ---------- */
    let cur = o.depart; let cible = o.depart;
    const pas_ = { x: 0, v: 0 }; let passage = null; // { vers, but } : but 1 = on y va, 0 = on revient sur ses pas
    let enAttente = false;
    const regler = () => {
        if (!passage) { u('uMode', 0); u('uT', 0); lier('tY', poses[cur]); return; }
        u('uMode', 1); u('uT', pas_.x);
    };
    const lancer = async () => {
        if (passage || enAttente || cur === cible) return;
        enAttente = true;
        const vers = cible;
        try {
            await tex(vers);
        } catch (e) { enAttente = false; return; } // l'image n'est pas venue : la saison affichée reste, la case suivante réessaiera
        enAttente = false;
        if (cible === cur) return;
        lier('tY', poses[cur]); lier('tO', poses[vers]);
        passage = { vers, but: 1 };
        pas_.x = reduit ? 1 : 0; pas_.v = 0;
        regler();
        reveiller();
    };
    const finir = () => {
        if (passage.but === 1) cur = passage.vers;
        passage = null; pas_.x = 0; pas_.v = 0;
        regler();
        lancer();
    };
    const vouloir = (i) => {
        cible = i;
        if (passage) { passage.but = cible === cur ? 0 : 1; reveiller(); } // on revient sur ses pas : sans saut
        else lancer();
    };

    /* ---------- mouvement ---------- */
    let visible = true;
    let image = 0; let avant = 0;
    let durees = []; let derniere = 0;
    const veiller = () => { // l'appareil peine : on dessine un peu moins fin plutôt que de saccader
        const t = performance.now(); const d = t - derniere; derniere = t;
        if (d > 250) { durees = []; return; }
        durees.push(d);
        if (durees.length < 24) return;
        const milieu = durees.sort((x, y) => x - y)[12]; durees = [];
        if (milieu > 21 && finesse > 0.5) { finesse = Math.max(0.5, finesse * (milieu > 34 ? 0.66 : 0.82)); tailler(mise.w, mise.h); }
    };
    const dessiner = () => { gl.drawArrays(gl.TRIANGLES, 0, 3); };
    const tour = (t) => {
        image = 0;
        const dt = avant ? Math.min((t - avant) / 1000, 0.05) : 1 / 60;
        avant = t;
        veiller();
        let vit = false;
        if (passage) {
            // une autre saison est déjà demandée (flèches enchaînées) : le passage en cours se hâte, sans saut, puis le suivant part
            const presse = cible !== cur && cible !== passage.vers;
            if (reduit) pas_.x = passage.but; else ressort(pas_, passage.but, presse ? 9 : 3.4, dt);
            regler();
            if (pas_.x === passage.but) finir(); else vit = true;
        }
        dessiner();
        if (vit && visible) image = requestAnimationFrame(tour); else avant = 0;
    };
    const reveiller = () => { if (!image && visible) image = requestAnimationFrame(tour); };

    regler();
    return {
        tailler,
        dessiner,
        saison: vouloir,
        /** On s'approche d'une case : sa saison est demandée au réseau, elle est là au clic. */
        precharger: (i) => { tex(i).catch(() => {}); },
        /** @param {number[]} ligne dernière ligne du titre dans le cadre : x0, x1, haut, ligne de base (parts du cadre) */
        titre: (plume, couleur, clair, ligne) => {
            lier('tTitre', texTitre);
            gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, plume);
            // les couronnes peuvent mordre le bas des lettres ; si elles en cachent plus de 40 %, le titre passe devant
            // (décidé une fois pour ce cadrage, jamais d'une saison à l'autre)
            const [fx, fy, lw, lh] = vue; const [x0, x1, haut, base] = ligne;
            const recouvre = COURONNES.map(([h, g, d]) => {
                const gauche = fx + (g - fx) / lw; const droite = fx + (d - fx) / lw;
                return droite > x0 && gauche < x1 ? (base - (fy + (h - fy) / lh)) / (base - haut) : 0;
            });
            u('uDevant', Math.max(...recouvre) > 0.4 ? 1 : 0);
            u('uTitreC', couleur); u('uTitreClair', clair); u('uTitreA', 1);
        },
        montrer: (v) => { visible = v; if (v) reveiller(); },
    };
}

/* ======================= la section du site : vues des cases, titre dans le ciel ======================= */

/** Un élément en une ligne : attributs, texte, enfants. */
function el(balise, attributs = {}, ...enfants) {
    const n = document.createElement(balise);
    for (const [k, v] of Object.entries(attributs)) {
        if (k === 'texte') n.textContent = v;
        else if (v !== false && v != null) n.setAttribute(k, v === true ? '' : v);
    }
    n.append(...enfants);
    return n;
}

/** Couleur d'un jeton du thème, lue sur le bloc, en rouge, vert, bleu de 0 à 1. */
function couleurJeton(nom) {
    const c = document.createElement('canvas');
    c.width = 1; c.height = 1;
    const p = c.getContext('2d', { willReadFrequently: true });
    p.fillStyle = getComputedStyle(bloc).getPropertyValue(nom).trim() || '#1a2a20';
    p.fillRect(0, 0, 1, 1);
    return [...p.getImageData(0, 0, 1, 1).data.slice(0, 3)].map((x) => x / 255);
}

/** Point d'appui du cadrage de l'image de secours (object-position), en parts : la scène cadre exactement pareil. */
function appuiDe(img) {
    const [x, y] = getComputedStyle(img).objectPosition.split(' ').map((v) => (v.endsWith('%') ? parseFloat(v) / 100 : 0.5));
    return [Number.isFinite(x) ? x : 0.5, Number.isFinite(y) ? y : 0.5];
}

/** Coupe le titre en deux lignes de longueur voisine, entre deux mots ; à longueur égale, avant un petit mot (« pour ses quatre saisons »). */
function deuxLignes(texte) {
    const mots = texte.split(/\s+/);
    const petits = /^(pour|en|de|du|des|à|au|aux|dans|sous|sur|avec|et)$/i;
    let mieux = [texte, ''];
    let note = Infinity;
    for (let k = 1; k < mots.length; k += 1) {
        const a = mots.slice(0, k).join(' '); const b = mots.slice(k).join(' ');
        const n = Math.max(a.length, b.length) - (petits.test(mots[k]) ? 1.5 : 0);
        if (n < note) { note = n; mieux = [a, b]; }
    }
    return mieux;
}

async function monter() {
    const place = bloc.querySelector('.piece-scene');
    const secours = place.querySelector('.piece-secours');
    const img = secours.querySelector('img');
    const titreSite = bloc.querySelector('.piece-fiche .section-title');
    const cases = [...bloc.querySelectorAll('.piece-cases[data-reglage="1"] .piece-case')];
    const vues = [...bloc.querySelectorAll('.piece-case-vue')];
    const choisie = () => Math.max(0, cases.findIndex((c) => c.querySelector('input').checked));
    let vue = null;
    bloc.addEventListener('piece:reglage', (e) => { vue?.saison(e.detail.etape); });

    await approche(place);
    // les vues des cases : quatre petites images, peintes dès qu'elles arrivent (elles ne dépendent pas de la carte graphique)
    const petites = SAISONS.map((s) => decoder(adresse(`${telephone ? 'petit/' : ''}vues/${s}.webp`)));
    petites.forEach((p) => p.catch(() => {}));
    if (!img.complete) await new Promise((suite, refus) => { img.addEventListener('load', suite, { once: true }); img.addEventListener('error', refus, { once: true }); });
    await img.decode();
    const appui = appuiDe(img);
    const peindreVues = async () => {
        for (const [i, toileVue] of vues.entries()) {
            const im = await petites[i];
            const d = Math.min(window.devicePixelRatio || 1, 2);
            const w = Math.max(1, Math.round(toileVue.clientWidth * d)); const h = Math.max(1, Math.round(toileVue.clientHeight * d));
            if (toileVue.width !== w || toileVue.height !== h) { toileVue.width = w; toileVue.height = h; }
            let sw = im.width; let sh = im.height;
            if (w / h > sw / sh) sh = sw * h / w; else sw = sh * w / h;
            toileVue.getContext('2d').drawImage(im, (im.width - sw) * appui[0], (im.height - sh) * appui[1], sw, sh, 0, 0, w, h);
        }
    };
    peindreVues().catch(() => {});

    // le décor : la toile, et le titre à dessiner dans le ciel (ce calque ne sert qu'à mesurer où l'écrire)
    const toile = el('canvas', { class: 'calques-toile', role: 'img', 'aria-label': img.alt });
    const titre = el('div', { class: 'calques-titre', 'aria-hidden': 'true' }, ...deuxLignes(titreSite.textContent.trim()).map((t) => el('span', { texte: t })));
    const cadre = el('div', { class: 'calques-cadre' }, toile, titre);
    place.append(cadre); // au-dessus de l'image de secours, transparent jusqu'à ce que la scène soit prête

    const premiere = await createImageBitmap(img, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    vue = await creer(toile, { premiere, depart: 0, appui }); // l'image de secours est la première saison, le printemps

    /* ---------- le titre : le vrai titre reste dans la fiche (lu, sélectionnable) ; la scène le dessine dans le ciel ---------- */
    const plume = document.createElement('canvas');
    const dessinerTitre = () => {
        const d = Math.min(Math.min(window.devicePixelRatio || 1, 1.5) * 2, Math.max(1, 2600 / cadre.clientWidth)); // dessiné plus grand puis réduit : bords lisses
        plume.width = Math.round(cadre.clientWidth * d);
        plume.height = Math.round(cadre.clientHeight * 0.5 * d);
        const p = plume.getContext('2d');
        const c = cadre.getBoundingClientRect();
        const st = getComputedStyle(titre);
        p.scale(d, d);
        p.fillStyle = '#fff';
        p.font = `${st.fontWeight} ${st.fontSize} ${st.fontFamily}`;
        p.letterSpacing = st.letterSpacing === 'normal' ? '0px' : st.letterSpacing;
        p.textBaseline = 'alphabetic';
        let derniere = [0, 0, 0, 0];
        for (const ligne of titre.children) {
            const b = ligne.getBoundingClientRect();
            const m = p.measureText(ligne.textContent);
            const y = b.top - c.top + (b.height - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent;
            p.fillText(ligne.textContent, b.left - c.left, y);
            derniere = [(b.left - c.left) / c.width, (b.left - c.left + m.width) / c.width, (y - m.actualBoundingBoxAscent) / c.height, y / c.height];
        }
        vue.titre(plume, couleurJeton('--color-bg'), couleurJeton('--color-text-main'), derniere); // l'encre et le papier de la section
    };
    let largeurVues = vues[0]?.clientWidth;
    const cadrer = () => {
        if (vues[0] && vues[0].clientWidth !== largeurVues) { largeurVues = vues[0].clientWidth; peindreVues().catch(() => {}); }
        if (!vue.tailler(cadre.clientWidth, cadre.clientHeight)) return;
        dessinerTitre();
        vue.dessiner();
    };

    await document.fonts.load(`80px ${getComputedStyle(titre).fontFamily}`);
    vue.tailler(cadre.clientWidth, cadre.clientHeight);
    dessinerTitre();
    vue.dessiner();
    if (choisie() !== 0) vue.saison(choisie()); // une case choisie avant que la scène soit prête

    // la saison d'une case est demandée au réseau dès qu'on s'en approche : elle est là quand on la choisit
    cases.forEach((c, i) => {
        for (const n of ['pointerenter', 'focusin', 'touchstart']) c.addEventListener(n, () => vue.precharger(i), { passive: true });
    });
    const calme = window.requestIdleCallback || ((f) => setTimeout(f, 1500));
    calme(() => vue.precharger((choisie() + 1) % SAISONS.length), { timeout: 4000 }); // la saison suivante, au calme

    cadre.dataset.pret = '';
    const visible = new IntersectionObserver(([e]) => vue.montrer(e.isIntersecting));
    visible.observe(cadre);
    const observer = new ResizeObserver(cadrer);
    observer.observe(cadre);
    toile.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        observer.disconnect();
        visible.disconnect();
        cadre.remove();
        place.append(secours);
        bloc.dataset.signature = 'secours';
    }, { once: true });

    // l'image de secours s'efface une fois la scène fondue par-dessus ; mouvement réduit : tout de suite
    if (!reduit) await new Promise((suite) => { setTimeout(suite, 640); });
    secours.remove();
    bloc.dataset.signature = 'prete';
}

if (bloc) {
    const donnees = !navigator.connection?.saveData; // économie de données : l'image fixe suffit (le socle ne charge déjà pas la scène)
    (donnees ? monter() : Promise.reject(new Error('économie de données'))).catch(() => {
        bloc.querySelector('.calques-cadre')?.remove();
        bloc.dataset.signature = 'secours'; // pas de WebGL2 ou erreur : image de secours et liste des étapes
    });
}

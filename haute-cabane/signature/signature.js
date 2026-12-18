/**
 * Signature de La Haute Cabane : scène en calques (D-591), image créée par Nano Banana 3 (dossier de travail signature/nano/, D-594).
 * Une seule image découpée en plans (media/*.webp, versions téléphone dans media/petit/), recomposée par la carte graphique en WebGL2, sans
 * aucune bibliothèque. Moyen principal « S'approcher » : la maison, ses trois fenêtres, une chambre par fenêtre ; appoints : l'heure et le
 * temps (cases du socle, content.commande « reglages »), la main qui agit (brume écartée, sillon dans la neige fraîche, lanterne la nuit), et
 * l'heure vraie à Saint-Véran. Même contrat que toute signature à cases (D-562) : le socle écrit les cases ; la scène écoute
 *   piece:reglage { valeur, etape }   l'heure (content.etapes)
 *   piece:second  { cas }             le temps (content.second)
 * Rien n'est chargé avant que la scène approche de l'écran ; images décodées hors de la page et posées une à une, programme attendu par
 * KHR_parallel_shader_compile ; si les images prennent plus de 21 ms, la scène se dessine un peu moins fin au lieu de saccader ; au premier
 * échec ou si la carte graphique lâche : data-signature="secours" (image et liste des étapes). Mouvement réduit : pas d'approche animée, pas
 * d'élan, états atteints d'un coup. Positions de la maison, des fenêtres, du soleil : media/calques.json.
 */
const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const tactile = window.matchMedia('(pointer: coarse)').matches;
const borne = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lisse = (a, b, x) => { const t = borne((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** Ressort à amortissement critique : part doucement, arrive doucement, reprend sans à-coup si on change d'avis en route. */
function ressort(e, cible, raideur, dt) {
    const k = Math.exp(-raideur * dt);
    const d = e.x - cible;
    const t = (e.v + raideur * d) * dt;
    e.x = cible + (d + t) * k;
    e.v = (e.v - raideur * t) * k;
    if (Math.abs(e.x - cible) < 0.0012 && Math.abs(e.v) < 0.004) { e.x = cible; e.v = 0; }
    return e.x !== cible;
}

class Moteur {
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

    valeurs2() { return this.poids.map((p) => p.x); }

    poser() { this.o.appliquer(this.f.x, this.valeurs2()); }

    regler(i, direct = reduit) {
        this.cible = this.o.etats[i];
        if (direct) { this.f.x = this.cible; this.f.v = 0; this.poser(); }
        this.reveiller();
    }

    regler2(i, direct = reduit) {
        this.choix2 = i;
        if (direct) { this.poids.forEach((p, k) => { p.x = k === i ? 1 : 0; p.v = 0; }); this.poser(); }
        this.reveiller();
    }

    reveiller() {
        if (!this.image) { this.avant = 0; this.image = requestAnimationFrame((t) => this.tour(t)); }
    }

    tour(t) {
        this.image = 0;
        const dt = this.avant ? Math.min((t - this.avant) / 1000, 0.05) : 1 / 60;
        this.avant = t;
        let bouge = ressort(this.f, this.cible, this.o.raideur ?? 4.2, dt);
        this.poids.forEach((p, k) => { if (ressort(p, k === this.choix2 ? 1 : 0, 4.2, dt)) bouge = true; });
        if (bouge || this.bougeait) this.poser();
        // pendant le mouvement, les ombres ne se recalculent qu'une image sur deux ; la dernière image les a toujours justes
        this.paire = !this.paire;
        if (bouge && this.paire) this.o.garderOmbres?.();
        this.bougeait = bouge;
        const vit = this.o.avancer ? this.o.avancer(dt) : false;
        this.o.dessiner();
        if (bouge || vit) this.image = requestAnimationFrame((u) => this.tour(u));
    }
}

const SOMMETS = `#version 300 es
in vec2 p; out vec2 v;
void main() { v = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAGMENTS = `#version 300 es
precision highp float;
in vec2 v; out vec4 sortie;
uniform sampler2D tMont, tForet, tSol, tFraiche, tLum, tNuages, tBruit, tPres, tVitres, tSapin, tTitre, tMain, tTrace;
uniform vec2 uTaille; uniform vec4 uCadre; uniform vec2 uCam; uniform float uAvance, uTemps, uTitreA, uLant;
uniform vec2 uDecal, uLantP; uniform vec3 uFen, uTitre; uniform vec4 rPres, rVitres, uSapin;
uniform float uBrume, uNeige, uEtoiles, uSoleilVu;
uniform vec3 uHaut, uBas, uLueur, uSoleil, uOmbreM, uClairM, uOmbreF, uClairF, uOmbreS, uClairS, uVoile, uCoulBrume, uCoulLampe;
uniform float uRase, uVoileM, uExpo;
uniform vec2 uPivot, uF1, uF2, uF3, uSoleilP, uBrumeY; uniform float uK, uLigne, uRatio, uEch, uTitreDevant; // repères de l'image
uniform vec4 rMont, rForet, rSol, rFraiche, rLum, rNuages; // x0, y0, x1, y1 dans la photo

float hach(vec2 q) { q = fract(q * vec2(123.34, 456.21)); q += dot(q, q + 45.32); return fract(q.x * q.y); }
float bruit(vec2 q) { return texture(tBruit, q).r; }
vec3 lin(vec3 c) { return c * c * (0.305 * c + 0.69) ; }
vec4 plan(sampler2D t, vec2 q, vec4 r) {
    vec2 u = (q - r.xy) / (r.zw - r.xy);
    u.x = clamp(u.x, 0.001, 0.999);
    if (u.y < 0.0) return vec4(0.0);
    vec4 c = texture(t, vec2(u.x, min(u.y, 0.998)));
    return vec4(lin(c.a > 0.004 ? c.rgb / c.a : c.rgb), c.a);
}
/* la même matière sous une autre lumière : les creux prennent la couleur du ciel, les parties claires celle du soleil */
vec3 eclairer(vec3 c, vec3 ombre, vec3 clair, float a, float b) {
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    return c * mix(ombre, clair, smoothstep(a, b, l));
}
/* un plan à la profondeur z : 0 au niveau de la maison, négatif au loin, positif devant. En s'approchant (uAvance), la maison grandit 3,3 fois, la forêt 1,9 fois, les crêtes pas du tout */
vec2 vers(vec2 q, float z) {
    float s = z <= 0.0 ? max(0.0, uK * (1.0 + 1.675 * z)) : uK * (1.0 + 0.25 * z);
    return (q - uPivot) * exp(-uAvance * s) + uPivot - uCam * z;
}
float nappe(vec2 q, float ech, float vit, float graine) {
    vec2 u = vec2(q.x * ech + uTemps * vit, q.y * ech * 2.6 + graine);
    return bruit(u) * 0.62 + bruit(u * 2.3 + 0.37 - uTemps * vit * 0.6) * 0.38;
}
float flocons(vec2 px, float taille, float vit, float graine) {
    vec2 q = px / taille; q.y -= uTemps * vit; q.x += sin(uTemps * 0.35 + q.y * 0.5 + graine) * 0.35 + uTemps * vit * 0.18;
    vec2 c = floor(q); vec2 f = fract(q) - 0.5;
    float h = hach(c + graine);
    vec2 o = vec2(h - 0.5, hach(c + graine + 7.1) - 0.5) * 0.66;
    float ray = mix(0.05, 0.13, hach(c + graine + 3.7));
    return smoothstep(ray, ray * 0.25, length(f - o)) * step(0.42, h);
}
void main() {
    vec2 ecran = vec2(v.x, 1.0 - v.y);
    vec2 q = uCadre.xy + (ecran - uDecal * uAvance) * uCadre.zw;
    /* la main : x = ce qu'elle a écarté, yz = le sens du geste */
    vec3 main_ = texture(tMain, ecran).rgb; vec2 elan = (main_.yz * 255.0 - 127.0) / 127.0;
    float ouvert = smoothstep(0.02, 0.85, main_.x);
    float br = uBrume * (1.0 - 0.94 * ouvert);
    vec2 dl = (ecran - uLantP) * vec2(uTaille.x / uTaille.y, 1.0); float dl2 = dot(dl, dl);
    float lanterne = uLant * (exp(-dl2 * 55.0) * 0.75 + exp(-dl2 * 14.0) * 0.40);
    float ratio = uRatio;

    /* ---- ciel ---- */
    vec2 qc = vers(q, -1.0);
    float h = clamp(qc.y / 0.40, 0.0, 1.15);
    vec3 c = mix(uHaut, uBas, pow(h, 1.35));
    vec2 ds = (qc - uSoleilP) * vec2(ratio, 1.0);
    float r = length(ds * vec2(0.82, 1.0));
    c += uLueur * (exp(-r * 3.1) * 0.75 + exp(-r * 9.0) * 1.1);
    c += uSoleil * uSoleilVu * smoothstep(0.060, 0.0, r) * 5.0;
    vec2 un = (qc - rNuages.xy) / (rNuages.zw - rNuages.xy);
    float nu = (texture(tNuages, vec2(clamp(un.x, 0.0, 1.0), clamp(un.y, 0.0, 1.0))).r - 0.5) * 2.0 * smoothstep(1.0, 0.75, un.y);
    c *= 1.0 + nu * 0.55; c += uLueur * max(nu, 0.0) * 0.35;
    if (uEtoiles > 0.01) {
        vec2 g = qc * vec2(ratio, 1.0) * 95.0; vec2 ce = floor(g); float e = hach(ce);
        vec2 pe = (vec2(hach(ce + 3.1), hach(ce + 9.2)) - 0.5) * 0.7;
        float px = 95.0 * uCadre.w / uTaille.y;
        float gr = mix(0.55, 1.35, pow(hach(ce + 5.5), 6.0));
        float et = smoothstep(px * gr * 1.25, px * gr * 0.2, length(fract(g) - 0.5 - pe)) * step(0.80, e);
        c += vec3(0.80, 0.88, 1.0) * et * mix(0.18, 1.1, pow(hach(ce + 1.7), 3.0)) * uEtoiles * smoothstep(0.44, 0.12, qc.y);
    }
    float couvert = max(uNeige * 0.85, uBrume * 0.45);
    vec3 plafond = mix(uBas, uVoile, 0.5) * 0.9;
    c = mix(c, plafond * (0.86 + 0.28 * nappe(qc, 0.7, 0.002, 0.2)), couvert);

    /* ---- le titre, posé dans le ciel : les sommets passent devant ---- */
    vec2 et = (vers(q, -0.80) - uCadre.xy) / uCadre.zw;
    float lettres = (et.x > 0.0 && et.x < 1.0 && et.y > 0.0 && et.y < 0.5) ? pow(texture(tTitre, vec2(et.x, et.y * 2.0)).r, mix(0.8, 2.1, step(0.5, uTitre.r))) * uTitreA : 0.0; // bords des lettres lisses en clair comme en foncé
    if (uTitreDevant < 0.5) c = mix(c, uTitre, lettres);

    /* ---- crêtes ---- */
    vec2 qm = vers(q, -0.62);
    vec4 m = plan(tMont, qm, rMont);
    float lm = dot(m.rgb, vec3(0.33));
    m.rgb = mix(m.rgb, vec3(0.52, 0.58, 0.66) * (0.35 + 1.1 * smoothstep(0.0, 0.32, lm)), uNeige * 0.62 * smoothstep(0.012, 0.14, lm));
    float alt = smoothstep(0.50, 0.27, qm.y + (bruit(qm * vec2(2.1, 0.7)) - 0.5) * 0.10);
    vec3 cm = eclairer(m.rgb, uOmbreM, mix(uClairM, mix(uOmbreM, uClairM, alt), uRase), mix(0.015, 0.004, uRase), mix(0.22, 0.075, uRase));
    float vm = uVoileM * (0.35 + 0.65 * smoothstep(0.30, 0.52, qm.y));
    cm = mix(cm, uVoile, clamp(vm + uNeige * 0.42, 0.0, 0.94));
    cm += uLueur * exp(-r * 8.5) * 0.55;
    float bm = br * smoothstep(0.26, 0.47, qm.y + (nappe(qm - elan * 0.05, 0.85, 0.006, 0.1) - 0.5) * 0.34);
    vec3 brume = uCoulBrume + uCoulLampe * lanterne * 0.22;
    cm = mix(cm, brume, bm * 0.97);
    c = mix(c, cm, m.a);

    /* ---- forêt ---- */
    vec2 qf = vers(q, -0.28);
    vec4 f = plan(tForet, qf, rForet);
    float lf = dot(f.rgb, vec3(0.33));
    float givre = bruit(qf * vec2(9.0, 7.0)) * 0.5 + bruit(qf * vec2(23.0, 17.0)) * 0.5;
    f.rgb = mix(f.rgb, vec3(0.50, 0.56, 0.64) * (0.25 + 1.3 * smoothstep(0.0, 0.22, lf)), uNeige * smoothstep(0.004, 0.07, lf * (0.5 + givre)) * 0.82);
    vec3 cf = eclairer(f.rgb, uOmbreF, uClairF, 0.01, 0.20);
    cf += uLueur * exp(-r * 7.0) * 0.10;
    cf += f.rgb * uCoulLampe * lanterne * 2.6;
    float fond = smoothstep(0.66, 0.34, qf.y);
    cf = mix(cf, uVoile, clamp(uVoileM * 0.30 * fond + uNeige * (0.10 + 0.34 * fond), 0.0, 1.0));
    float bf = br * smoothstep(0.20, 0.90, 0.64 + (nappe(qf + vec2(0.3, 0.0) - elan * 0.05, 0.80, 0.010, 0.6) - 0.5) * 0.95 - abs(qf.y - uBrumeY.x) * 2.3);
    float bas_ = smoothstep(uBrumeY.x - 0.235, uBrumeY.x - 0.075, qf.y); // les cimes du haut dépassent de la brume (0,31 et 0,47 pour la photo libre)
    cf = mix(cf, brume, clamp(bf * 0.92 * bas_ + br * 0.16 * fond, 0.0, 1.0));
    c = mix(c, cf, f.a);
    /* écran large et bas : les sommets couvriraient tout le titre, il passe alors devant les crêtes et la forêt */
    if (uTitreDevant > 0.5) c = mix(c, uTitre, lettres);

    /* ---- la neige et les chalets : le sol avance vers nous en descendant ---- */
    float zs = max(0.0, (vers(q, 0.0).y - uLigne) / (1.0 - uLigne)) * 1.15;
    vec2 qs = vers(q, zs);
    vec4 s = plan(tSol, qs, rSol);
    vec2 up = (qs - rPres.xy) / (rPres.zw - rPres.xy);
    if (all(greaterThan(up, vec2(0.0))) && all(lessThan(up, vec2(1.0)))) { vec4 pr = texture(tPres, up); s.rgb = mix(s.rgb, lin(pr.rgb / max(pr.a, 0.01)), pr.a); }
    vec2 uf = (qs - rFraiche.xy) / (rFraiche.zw - rFraiche.xy);
    if (uNeige > 0.01 && uf.x > 0.0 && uf.y > 0.0 && uf.x < 1.0) {
        vec4 fr = texture(tFraiche, min(uf, vec2(0.999)));
        s.rgb = mix(s.rgb, lin(fr.rgb / max(fr.a, 0.01)), fr.a * smoothstep(0.15, 0.95, uNeige));
    }
    vec3 cs = eclairer(s.rgb, uOmbreS, uClairS, 0.06, 0.62);
    float creux = bruit(qs * vec2(1.3, 2.4)) - 0.5;
    cs *= 1.0 + creux * 0.16 * step(uLigne - 0.005, qs.y);
    /* ce que la main trace dans la neige fraîche : un creux bleuté, un bord qui accroche la lumière */
    float l0 = uLigne - 0.005;
    if (uNeige > 0.01 && qs.y > l0) {
        vec2 ut = vec2(qs.x, (qs.y - l0) / (1.0 - l0)); vec2 e = vec2(1.4 / 512.0, 1.4 / 96.0);
        float cr = texture(tTrace, ut).r;
        float pente = texture(tTrace, ut - e).r - texture(tTrace, ut + e).r; // creux : le bord côté soleil est dans l'ombre
        cs *= mix(vec3(1.0), vec3(0.60, 0.68, 0.84), cr * uNeige) * (1.0 + clamp(pente * 1.5, -0.32, 0.36) * uNeige);
    }
    cs += s.rgb * uCoulLampe * lanterne * 0.85;
    /* chaque chambre a sa fenêtre : un canal par chambre (gauche, pignon, droite), pour la lueur comme pour les vitres */
    vec2 ul = (qs - rLum.xy) / (rLum.zw - rLum.xy);
    if (all(greaterThan(ul, vec2(0.0))) && all(lessThan(ul, vec2(1.0)))) {
        float l = dot(max(texture(tLum, ul).rgb - 0.02, 0.0) / 0.98, uFen);
        cs += uCoulLampe * l * (0.10 + 1.15 * s.rgb) * 0.50;
    }
    vec2 uv = (qs - rVitres.xy) / (rVitres.zw - rVitres.xy);
    if (all(greaterThan(uv, vec2(0.0))) && all(lessThan(uv, vec2(1.0)))) {
        vec3 vv = texture(tVitres, uv).rgb; float vi = max(vv.r, max(vv.g, vv.b)); float feu = dot(vv, uFen) / max(vi, 0.001);
        cs = mix(cs, uCoulLampe * vec3(1.0, 1.12, 1.35) * (0.5 + 2.3 * vi), min(1.0, vi * 1.5 * feu));
    }
    cs = mix(cs, uVoile, uNeige * 0.10);
    float bs = br * smoothstep(0.40, 0.70, nappe(qs + vec2(0.1, 0.4) - elan * 0.05, 0.95, 0.014, 0.3) + 0.20 - abs(qs.y - uBrumeY.y) * 4.2);
    cs = mix(cs, brume, bs * 0.55);
    c = mix(c, cs, s.a);

    /* halo des fenêtres dans l'air : plus large quand il y a de la brume ou de la neige */
    vec2 a1 = (qs - uF1) * vec2(ratio, 1.0) / uEch; vec2 a2 = (qs - uF3) * vec2(ratio, 1.0) / uEch;
    vec2 a3 = (qs - uF2) * vec2(ratio, 1.0) / uEch;
    vec3 ha = vec3(exp(-dot(a1, a1) * 900.0), 0.6 * exp(-dot(a3, a3) * 1500.0), exp(-dot(a2, a2) * 900.0)) + vec3(exp(-length(a1) * 16.0), 0.6 * exp(-length(a3) * 20.0), exp(-length(a2) * 16.0)) * (0.10 + 0.45 * br + 0.2 * uNeige);
    c += uCoulLampe * dot(ha, uFen) * 0.10;

    /* ---- le sapin tout proche : il sort du cadre quand on s'approche, la main fait bouger ses branches ---- */
    if (uSapin.z > 0.0) {
        vec2 ce = vec2(0.30, 0.75);
        vec2 us = ((ecran - ce) * exp(-uAvance * 2.2) + ce - uCam * 1.7 / uCadre.zw - uSapin.xy) / uSapin.zw;
        float libre = 1.0 - us.y; us.x -= (elan.x * 0.10 + sin(uTemps * 0.7 + us.y * 2.0) * 0.006 * max(uBrume, uNeige)) * libre;
        if (us.x > 0.0 && us.x < 1.0 && us.y > 0.0 && us.y < 1.0) {
            vec4 sa = texture(tSapin, us); vec3 t = lin(sa.rgb / max(sa.a, 0.01)); float lt = dot(t, vec3(0.33));
            t = mix(t, vec3(0.50, 0.56, 0.64) * (0.2 + 1.5 * smoothstep(0.0, 0.20, lt)), uNeige * smoothstep(0.006, 0.07, lt) * 0.8);
            vec3 ct = eclairer(t, uOmbreF, uClairF, 0.01, 0.20) * 0.85 + t * uCoulLampe * lanterne * 3.2;
            c = mix(c, mix(ct, brume, br * 0.10), sa.a);
        }
    }

    /* neige qui tombe, du fond vers le devant */
    if (uNeige > 0.01) {
        vec2 px = (ecran * uTaille) * (900.0 / max(uTaille.y, 1.0)) + uCam * 900.0 - elan * 70.0;
        float n = flocons(px, 15.0, 2.0, 1.0) * 0.45 + flocons(px + uCam * 500.0, 26.0, 1.7, 5.0) * 0.6 + flocons(px + uCam * 1200.0, 46.0, 1.45, 9.0) * 0.75 + flocons(px + uCam * 2600.0, 92.0, 1.15, 13.0) * 0.55;
        c = mix(c, uVoile * 1.5 + 0.10, clamp(n, 0.0, 1.0) * uNeige * 0.85);
    }

    c *= uExpo;
    c = c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14); // courbe de pellicule
    c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
    c += (hach(gl_FragCoord.xy * 0.013 + fract(uTemps)) - 0.5) / 255.0 * 1.5;
    sortie = vec4(c, 1.0);
}`;

/* ---------- les quatre heures : couleurs en lumière linéaire ---------- */
const HEURES = [
    { // aube : le soleil arrive derrière le col, tout le premier plan est encore dans le bleu
        f: 0, jour: 1, blanc: 0, lant: 0.35, haut: [0.040, 0.075, 0.185], bas: [0.46, 0.25, 0.19], lueur: [1.25, 0.56, 0.20], soleil: [1, 0.8, 0.5], vu: 0.0,
        ombreM: [0.30, 0.33, 0.50], clairM: [0.48, 0.45, 0.62], ombreF: [0.26, 0.29, 0.42], clairF: [0.38, 0.40, 0.56], ombreS: [0.24, 0.27, 0.40], clairS: [0.36, 0.33, 0.45],
        voile: [0.42, 0.30, 0.36], voileM: 0.34, rase: 0, etoiles: 0.10, lampe: 1.0, brume: [0.50, 0.38, 0.45], expo: 1.0 },
    { // plein midi : la photo telle quelle, ciel dégagé
        f: 0.34, jour: 1, blanc: 0, lant: 0, haut: [0.022, 0.085, 0.27], bas: [0.16, 0.31, 0.52], lueur: [0.34, 0.34, 0.31], soleil: [1, 0.96, 0.88], vu: 0.0,
        ombreM: [1.10, 1.18, 1.32], clairM: [1.75, 1.66, 1.50], ombreF: [1.15, 1.20, 1.25], clairF: [1.55, 1.50, 1.42], ombreS: [0.90, 0.98, 1.10], clairS: [0.93, 0.93, 0.93],
        voile: [0.50, 0.64, 0.82], voileM: 0.13, rase: 0, etoiles: 0, lampe: 0, brume: [0.80, 0.86, 0.93], expo: 1.0 },
    { // soleil rasant : les crêtes s'allument, la vallée est déjà dans l'ombre
        f: 0.67, jour: 0, blanc: 1, lant: 0.15, haut: [0.055, 0.085, 0.22], bas: [0.40, 0.215, 0.235], lueur: [0.10, 0.03, 0.02], soleil: [1, 0.6, 0.4], vu: 0.0,
        ombreM: [0.50, 0.44, 0.66], clairM: [4.6, 1.55, 0.66], ombreF: [0.56, 0.48, 0.54], clairF: [0.80, 0.60, 0.58], ombreS: [0.33, 0.33, 0.48], clairS: [0.45, 0.35, 0.42],
        voile: [0.36, 0.23, 0.30], voileM: 0.12, rase: 1, etoiles: 0, lampe: 0.62, brume: [0.50, 0.35, 0.40], expo: 1.0 },
    { // nuit : la lune éclaire à peine, la fenêtre reste la seule lumière
        f: 1, jour: 0, blanc: 0, lant: 1, haut: [0.0025, 0.0060, 0.018], bas: [0.014, 0.030, 0.066], lueur: [0.010, 0.018, 0.036], soleil: [0, 0, 0], vu: 0.0,
        ombreM: [0.085, 0.12, 0.21], clairM: [0.20, 0.26, 0.38], ombreF: [0.060, 0.086, 0.155], clairF: [0.11, 0.145, 0.235], ombreS: [0.040, 0.060, 0.115], clairS: [0.064, 0.084, 0.140],
        voile: [0.022, 0.038, 0.085], voileM: 0.16, rase: 0, etoiles: 1, lampe: 1.35, brume: [0.050, 0.075, 0.145], expo: 1.0 },
];
function etat(f) {
    let i = 0;
    while (i < HEURES.length - 2 && f > HEURES[i + 1].f) i += 1;
    const a = HEURES[i];
    const b = HEURES[i + 1];
    const t = lisse(a.f, b.f, f);
    const m = (x, y) => (Array.isArray(x) ? x.map((v, k) => v + (y[k] - v) * t) : x + (y - x) * t);
    return Object.fromEntries(Object.keys(a).map((k) => [k, m(a[k], b[k])]));
}

async function tuileDeBruit(n = 256) {
    const t = new Float32Array(n * n);
    let graine = 7;
    const hasard = () => { graine = (graine * 16807) % 2147483647; return graine / 2147483647; };
    for (const [pas, poids] of [[64, 0.5], [32, 0.26], [16, 0.14], [8, 0.07], [4, 0.03]]) {
        await souffler();
        const c = n / pas;
        const g = Float64Array.from({ length: c * c }, hasard);
        const doux = Float64Array.from({ length: pas }, (_, k) => { const x = k / pas; return x * x * (3 - 2 * x); });
        for (let y = 0; y < n; y += 1) {
            const j0 = Math.floor(y / pas) * c; const j1 = (j0 + c) % (c * c); const w = doux[y % pas];
            for (let i = 0, x = 0; i < c; i += 1) { // une case de la grille : ses quatre coins ne se lisent qu'une fois
                const i1 = (i + 1) % c;
                const gauche = g[j0 + i] * (1 - w) + g[j1 + i] * w;
                const droite = g[j0 + i1] * (1 - w) + g[j1 + i1] * w;
                for (let k = 0; k < pas; k += 1, x += 1) t[y * n + x] += poids * (gauche + (droite - gauche) * doux[k]);
            }
        }
    }
    await souffler();
    let bas = 1; let haut = 0;
    for (let i = 0; i < t.length; i += 1) { if (t[i] < bas) bas = t[i]; if (t[i] > haut) haut = t[i]; }
    const o = new Uint8Array(t.length);
    for (let i = 0; i < t.length; i += 1) o[i] = ((t[i] - bas) / (haut - bas)) * 255;
    return o;
}

/** Rend la main à la page entre deux gros morceaux de préparation : le défilement et les clics passent toujours avant la scène. */
const souffler = () => new Promise((suite) => { if (window.requestIdleCallback) requestIdleCallback(suite, { timeout: 200 }); else setTimeout(suite, 8); });

/** Image décodée hors du fil de la page. */
async function image(adresse) {
    const r = await fetch(adresse);
    if (!r.ok) throw new Error(`image absente : ${adresse}`);
    return createImageBitmap(await r.blob(), { premultiplyAlpha: 'premultiply' });
}

/** @param {HTMLCanvasElement} toile @param {Record<string,string>} adresses @param {Record<string,number[]>} rep */
async function creer(toile, adresses, rep) {
    const gl = toile.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 indisponible');
    const noms = [['tMont', 'montagne'], ['tForet', 'foret_lisiere'], ['tSol', 'sol'], ['tFraiche', 'fraiche'], ['tLum', 'lumiere'], ['tNuages', 'nuages'], ['tPres', 'pres'], ['tVitres', 'vitres'], ['tSapin', 'sapin']];
    const chargees = noms.map(([, n]) => image(adresses[n]));
    chargees.forEach((c) => c.catch(() => {})); // l'erreur est relevée plus bas, à l'emploi de l'image
    const prog = gl.createProgram();
    const formes = [];
    const apart = gl.getExtension('KHR_parallel_shader_compile');
    for (const [type, source] of [[gl.VERTEX_SHADER, SOMMETS], [gl.FRAGMENT_SHADER, FRAGMENTS]]) {
        const s = gl.createShader(type);
        gl.shaderSource(s, source);
        gl.compileShader(s);
        gl.attachShader(prog, s);
        formes.push(s);
    }
    gl.linkProgram(prog);
    // la carte graphique prépare la scène de son côté : on attend sans figer la page
    if (apart) while (!gl.isContextLost() && !gl.getProgramParameter(prog, apart.COMPLETION_STATUS_KHR)) await new Promise((suite) => { setTimeout(suite, 16); });
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(formes.map((s) => gl.getShaderInfoLog(s)).join('\n') || 'carte graphique indisponible');
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const ap = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(ap);
    gl.vertexAttribPointer(ap, 2, gl.FLOAT, false, 0, 0);
    const lieux = {};
    const u = (nom, ...val) => {
        const l = (lieux[nom] ??= gl.getUniformLocation(prog, nom));
        const a = val.flat();
        gl[`uniform${a.length}f`](l, ...a);
    };

    const poser = (unite, nom, remplir, repete) => {
        gl.activeTexture(gl.TEXTURE0 + unite);
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        remplir();
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repete ? gl.REPEAT : gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, repete ? gl.REPEAT : gl.CLAMP_TO_EDGE);
        gl.uniform1i(gl.getUniformLocation(prog, nom), unite);
    };
    for (const [i, attendue] of chargees.entries()) { // une image à la fois, puis la page reprend la main
        const im = await attendue;
        await souffler();
        poser(i, noms[i][0], () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im));
        im.close();
    }
    const grain = await tuileDeBruit();
    poser(noms.length, 'tBruit', () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, grain), true);
    u('rMont', 0, rep.montagne[0], 1, rep.montagne[1]);
    u('rForet', 0, rep.foret[0], 1, rep.foret[1]);
    u('rSol', 0, rep.sol[0], 1, 1);
    u('rFraiche', rep.fraiche[0], rep.fraiche[1], rep.fraiche[2] ?? 1, 1);
    u('rLum', rep.lumiere[0], rep.lumiere[2], rep.lumiere[1], rep.lumiere[3]);
    u('rNuages', 0, 0, 1, rep.nuages[1]);
    u('uCoulLampe', 1.0, 0.50, 0.155);
    u('uPivot', rep.pivot); u('uLigne', rep.ligne); u('uRatio', rep.ratio); u('uEch', rep.echelle ?? 1); u('uSoleilP', rep.soleil); u('uBrumeY', rep.brume);
    u('uF1', rep.fenetres[0]); u('uF2', rep.fenetres[1]); u('uF3', rep.fenetres[2]);
    const [PX, PY] = rep.pivot; const LIGNE = rep.ligne; let K0 = rep.approche[0];

    u('rPres', rep.pres); u('rVitres', rep.vitres);
    const libre = (unite, nom, l, h, rvb) => {
        const t = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0 + unite);
        gl.bindTexture(gl.TEXTURE_2D, t);
        for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, p, v);
        gl.uniform1i(gl.getUniformLocation(prog, nom), unite);
        return (donnees) => {
            gl.activeTexture(gl.TEXTURE0 + unite);
            gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
            if (donnees instanceof Uint8Array) gl.texImage2D(gl.TEXTURE_2D, 0, rvb ? gl.RGB8 : gl.R8, l, h, 0, rvb ? gl.RGB : gl.RED, gl.UNSIGNED_BYTE, donnees);
            else gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, donnees);
        };
    };

    /* ---------- la main : deux petites grilles, l'une sur l'écran (brume, flocons, branches), l'autre sur la neige ---------- */
    const GL = 96; const GH = 60; const NL = 512; const NH = 96;
    const ouv = new Float32Array(GL * GH); const vx = new Float32Array(GL * GH); const vy = new Float32Array(GL * GH); const trace = new Float32Array(NL * NH);
    const o8 = new Uint8Array(GL * GH * 3); const t8 = new Uint8Array(NL * NH);
    const envMain = libre(noms.length + 1, 'tMain', GL, GH, true);
    const envTrace = libre(noms.length + 2, 'tTrace', NL, NH, false);
    const envTitre = libre(noms.length + 3, 'tTitre', 1, 1, false);
    envTitre(new Uint8Array(1));
    let agite = false; let marque = false;
    const coder = () => {
        for (let i = 0; i < ouv.length; i += 1) {
            o8[i * 3] = borne(ouv[i]) * 255;
            o8[i * 3 + 1] = 127 + borne(vx[i], -1, 1) * 127;
            o8[i * 3 + 2] = 127 + borne(vy[i], -1, 1) * 127;
        }
        envMain(o8);
    };
    coder(); envTrace(t8);
    const oublier = (dt) => { // la brume revient, les branches se calment, la neige recouvre peu à peu la trace
        if (agite) {
            const a = Math.exp(-dt / 1.9); const b = Math.exp(-dt / 0.55); let reste = 0;
            for (let i = 0; i < ouv.length; i += 1) { ouv[i] *= a; vx[i] *= b; vy[i] *= b; reste = Math.max(reste, ouv[i]); }
            agite = reste > 0.012;
            if (!agite) { ouv.fill(0); vx.fill(0); vy.fill(0); }
            coder();
        }
        if (marque && tombe > 0.02 && !pause) {
            const a = Math.exp(-dt / 16); let reste = 0;
            for (let i = 0; i < trace.length; i += 1) { trace[i] *= a; t8[i] = trace[i] * 255; reste = Math.max(reste, trace[i]); }
            marque = reste > 0.01;
            envTrace(t8);
        }
    };
    const versPhoto = (x, y) => { // même calcul que la carte graphique, pour le sol
        const f = (z) => {
            const e = Math.exp(-avance.x * K0 * (1 + 0.25 * z));
            return [(cadre.x + (x - decal[0] * avance.x) * cadre.l - PX) * e + PX - cam.x.x * z, (cadre.y + (y - decal[1] * avance.x) * cadre.h - PY) * e + PY - camY() * z];
        };
        return f(Math.max(0, (f(0)[1] - LIGNE) / (1 - LIGNE)) * 1.15);
    };
    const tracer = (x, y, dx, dy) => { // un sillon continu, plus fin au loin
        const pas = Math.max(1, Math.ceil((Math.hypot(dx * mise.w, dy * mise.h)) / 5));
        for (let n = 1; n <= pas; n += 1) {
            const [qx, qy] = versPhoto(x - dx * (1 - n / pas), y - dy * (1 - n / pas));
            if (qy <= LIGNE - 0.001 || qy > 1) continue;
            const loin = (qy - (LIGNE - 0.005)) / (1.005 - LIGNE); const rr = 0.0030 + 0.0046 * loin; const cx = qx * NL; const cy = loin * NH;
            const rx = rr * NL; const ry = (rr * rep.ratio * 0.6 * NH) / (1.005 - LIGNE);
            for (let j = Math.max(0, Math.floor(cy - ry * 2.4)); j <= Math.min(NH - 1, cy + ry * 2.4); j += 1) for (let i = Math.max(0, Math.floor(cx - rx * 2.4)); i <= Math.min(NL - 1, cx + rx * 2.4); i += 1) {
                const d = Math.hypot((i + 0.5 - cx) / rx, (j + 0.5 - cy) / ry);
                const c = j * NL + i; trace[c] = Math.max(trace[c], borne(1.3 - d * 0.72)); t8[c] = trace[c] * 255;
            }
            marque = true;
        }
    };
    const passer = (x, y, dx, dy) => {
        const r = 0.085; const ra = mise.w / mise.h;
        const pas = Math.max(1, Math.ceil(Math.hypot(dx * ra, dy) / (r * 0.5)));
        for (let n = 1; n <= pas; n += 1) {
            const px = x - dx * (1 - n / pas); const py = y - dy * (1 - n / pas);
            const ry = Math.ceil(r * 2.2 * GH); const rx = Math.ceil((r * 2.2 * GL) / ra);
            for (let j = Math.max(0, Math.floor(py * GH) - ry); j <= Math.min(GH - 1, py * GH + ry); j += 1) for (let i = Math.max(0, Math.floor(px * GL) - rx); i <= Math.min(GL - 1, px * GL + rx); i += 1) {
                const d = Math.hypot(((i + 0.5) / GL - px) * ra, (j + 0.5) / GH - py) / r;
                const p = Math.exp(-d * d); const c = j * GL + i;
                ouv[c] = Math.max(ouv[c], p);
                if (!reduit) { vx[c] = borne(vx[c] + (dx * ra * 9 * p) / pas, -1, 1); vy[c] = borne(vy[c] + (dy * 9 * p) / pas, -1, 1); }
            }
        }
        if (tombe > 0.5) tracer(x, y, dx, dy);
        agite = true;
        coder(); if (marque) envTrace(t8);
    };

    /* ---------- cadrage : tout le massif au large, la maison à droite de la fiche de près ---------- */
    let mise = { w: 0, h: 0, d: 0 };
    let cadre = { x: 0, y: 0, l: 1, h: 1 };
    let decal = [0, 0];
    let finesse = 1; // baisse toute seule si l'appareil peine, voir « veiller »
    const tailler = (w, h, densite = Math.min(window.devicePixelRatio || 1, 1.5) * finesse) => {
        if (w < 2 || h < 2 || (mise.w === w && mise.h === h && mise.d === densite)) return false;
        mise = { w, h, d: densite };
        toile.width = Math.round(w * densite);
        toile.height = Math.round(h * densite);
        gl.viewport(0, 0, toile.width, toile.height);
        const a = w / h; const large = w > 760;
        let l = large ? 0.93 : 0.5; let hh = (l * rep.ratio) / a;
        const haut = large ? 0.90 : 0.96;
        if (hh > haut) { hh = haut; l = (hh * a) / rep.ratio; }
        const y = Math.min(0.975 - hh, PY + 0.045 - hh * (large ? 0.815 : 0.83));
        const x = borne(PX - l * (large ? 0.64 : 0.5), 0.03, 0.97 - l);
        cadre = { x, y, l, h: hh };
        // de près : la maison se pose au milieu de ce que la fiche laisse libre
        const [ax, ay, tx, ty] = rep.arrivee;
        decal = large ? [ax - (PX - x) / l, ay - (PY - y) / hh] : [tx - (PX - x) / l, ty - (PY - y) / hh];
        K0 = rep.approche[large ? 0 : 1]; u('uK', K0);
        const basTitre = 0.146 + Math.min(0.073 * w, 0.15 * h) / h; // .titre-ciel de cabane.css
        u('uTitreDevant', large && (rep.crete - y) / hh < basTitre - 0.035 ? 1 : 0);
        u('uCadre', x, y, l, hh); u('uDecal', decal); u('uTaille', toile.width, toile.height);
        const hs = large ? 0.80 : 0.46; const ls = (hs * 0.56) / a;
        u('uSapin', 1 - ls * (large ? rep.sapin ?? 0.60 : 0.50), large ? 0.30 : 0.60, ls, hs);
        return true;
    };

    /* ---------- mouvement ---------- */
    const cam = { x: { x: 0, v: 0 }, y: { x: 0, v: 0 } };
    const vise = { x: 0, y: 0 };
    const avance = { x: reduit ? 0 : -0.07, v: 0 }; let but = 0; // 0 dehors, 1 devant la maison
    const fen = [1, 1, 1].map((x) => ({ x, v: 0 })); let choixFen = -1; let survol = -1;
    const lant = { x: { x: 0.7, v: 0 }, y: { x: 0.7, v: 0 }, f: { x: 0, v: 0 } }; let lantBut = 0; const lantVise = { x: 0.7, y: 0.7 };
    let lever = 0; let temps = 12; let meteo = 0; let tombe = 0; let pause = reduit; let visible = true; let heure = etat(0);
    const camY = () => cam.y.x - lever * 0.085;
    const dessiner = () => {
        u('uCam', cam.x.x, camY());
        u('uAvance', avance.x + lever * 0.05);
        u('uTemps', temps);
        u('uTitreA', borne(1 - avance.x * 2.2));
        u('uLant', lant.f.x * heure.lant); u('uLantP', lant.x.x, lant.y.x);
        const base = heure.lampe + 0.25 * meteo * (heure.lampe > 0.3 ? 1 : 1.6); // une fenêtre choisie s'allume même en plein jour
        u('uFen', ...fen.map((e, i) => Math.max(base * borne(e.x), choixFen === i || survol === i ? 1.15 * borne(e.x) * borne(avance.x * 1.4) : 0) * (1 + 0.25 * Math.max(0, e.x - 1))));
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const appliquer = (f, [, pBrume, pNeige]) => {
        const k = etat(f);
        heure = k;
        meteo = Math.max(pBrume, pNeige); tombe = pNeige;
        const gris = (c, t) => { const l = c[0] * 0.3 + c[1] * 0.5 + c[2] * 0.2; return c.map((x) => x + (l - x) * t); };
        const voile = 0.55 * pNeige + 0.35 * pBrume; // le temps couvert éteint les couleurs du soleil
        u('uHaut', k.haut); u('uBas', k.bas); u('uLueur', k.lueur.map((x) => x * (1 - 0.8 * pNeige) * (1 - 0.45 * pBrume))); u('uSoleil', k.soleil); u('uSoleilVu', k.vu);
        u('uOmbreM', k.ombreM); u('uClairM', k.clairM.map((x, i) => x + (k.ombreM[i] * 1.25 - x) * voile));
        u('uOmbreF', k.ombreF); u('uClairF', k.clairF);
        u('uOmbreS', k.ombreS); u('uClairS', gris(k.clairS, voile * 0.5));
        u('uVoile', gris(k.voile, 0.35 * pNeige)); u('uVoileM', k.voileM); u('uCoulBrume', k.brume);
        u('uRase', k.rase); u('uEtoiles', k.etoiles * (1 - pNeige) * (1 - 0.85 * pBrume)); u('uExpo', k.expo);
        u('uBrume', pBrume); u('uNeige', pNeige);
        const sombre = lisse(0.35, 0.65, k.jour + pNeige * k.blanc); // titre à l'encre sur un ciel clair, clair sur un ciel sombre
        u('uTitre', [1.75, 1.78, 1.85].map((x, i) => x + ([0.004, 0.012, 0.040][i] - x) * sombre));
    };
    /* ---------- l'appareil peine : on dessine un peu moins fin plutôt que de saccader ---------- */
    let durees = []; let derniere = 0;
    const veiller = () => {
        const t = performance.now(); const d = t - derniere; derniere = t;
        if (d > 250) { durees = []; return; } // la scène dormait, ou l'onglet était caché
        durees.push(d);
        if (durees.length < 24) return;
        const milieu = durees.sort((a, b) => a - b)[12]; durees = [];
        if (milieu > 21 && finesse > 0.5) { finesse = Math.max(0.5, finesse * (milieu > 34 ? 0.66 : 0.82)); tailler(mise.w, mise.h); }
    };
    const suivre = (e, b, r, dt) => ressort(e, b, r, dt);
    const avancer = (dt) => {
        let vit = false;
        veiller();
        const y = (v) => { if (v) vit = true; };
        y(suivre(cam.x, vise.x, 3.4, dt)); y(suivre(cam.y, vise.y, 3.4, dt));
        y(suivre(avance, but, 2.5, dt));
        fen.forEach((e, i) => y(suivre(e, but === 0 ? 1 : (survol >= 0 ? survol : choixFen) === i ? 1.35 : 0.04, 5, dt)));
        y(suivre(lant.x, lantVise.x, 9, dt)); y(suivre(lant.y, lantVise.y, 9, dt)); y(suivre(lant.f, lantBut, 4, dt));
        if (agite || marque) { oublier(dt); if (agite) vit = true; }
        if (!pause && visible && meteo > 0.02) { temps += dt; vit = true; }
        return vit && visible;
    };
    const moteur = new Moteur({ etats: HEURES.map((x) => x.f), nb2: 3, appliquer, dessiner, avancer, raideur: 3.2 });
    const sauter = () => { if (reduit) { avance.x = but; avance.v = 0; } moteur.reveiller(); };

    const AMPLE = window.innerWidth > 760 ? 0.034 : 0.022; // sur téléphone, le titre ne doit jamais toucher le bord
    const zone = toile.closest('section') || toile;
    let dernier = null;
    const main = (e) => {
        const b = toile.getBoundingClientRect();
        const x = (e.clientX - b.left) / b.width; const y = (e.clientY - b.top) / b.height;
        if (dernier && e.timeStamp - dernier.t < 160) passer(x, y, x - dernier.x, y - dernier.y);
        else { passer(x, y, 0, 0); if (lant.f.x < 0.02) { lant.x.x = x; lant.y.x = y; } }
        dernier = { x, y, t: e.timeStamp };
        lantVise.x = x; lantVise.y = y; lantBut = 1;
        return [x, y];
    };
    if (!tactile) {
        zone.addEventListener('pointermove', (e) => {
            const [x, y] = main(e);
            vise.x = borne((x - 0.5) * 2, -1, 1) * AMPLE * (reduit ? 0.4 : 1) * (but ? 0.45 : 1);
            vise.y = borne((y - 0.5) * 2, -1, 1) * AMPLE * 0.16;
            if (reduit) { cam.x.x = vise.x; cam.y.x = vise.y; }
            moteur.reveiller();
        });
        zone.addEventListener('pointerleave', () => { vise.x = 0; vise.y = 0; lantBut = 0; dernier = null; moteur.reveiller(); });
    } else { // au doigt : la page défile toujours verticalement, le geste horizontal et l'appui restent à la scène
        let depart = null;
        toile.addEventListener('pointerdown', (e) => { depart = { x: e.clientX, v: vise.x }; dernier = null; main(e); moteur.reveiller(); });
        toile.addEventListener('pointermove', (e) => {
            if (!depart) return;
            main(e);
            vise.x = borne(depart.v - ((e.clientX - depart.x) / toile.clientWidth) * AMPLE * 2.2, -AMPLE, AMPLE);
            moteur.reveiller();
        });
        for (const n of ['pointerup', 'pointercancel']) toile.addEventListener(n, () => { depart = null; dernier = null; lantBut = 0; vise.x = 0; moteur.reveiller(); });
    }
    moteur.poser();
    tailler(toile.clientWidth, toile.clientHeight);
    dessiner();
    return {
        moteur, tailler, dessiner, appliquer, main: passer, finesse: () => finesse,
        titre: (image) => { envTitre(image); dessiner(); },
        approcher: (v) => { but = v ? 1 : 0; sauter(); },
        chambre: (i) => { choixFen = i; moteur.reveiller(); },
        survoler: (i) => { survol = i; moteur.reveiller(); },
        defiler: (p) => { if (reduit || p === lever) return; lever = p; moteur.reveiller(); },
        place: (x, y, pres) => { // où tombe un point de la maison à l'écran (pour poser les zones cliquables)
            const g = pres ? Math.exp(K0) : 1; const d = pres ? decal : [0, 0];
            return [((x - PX) * g + PX - cadre.x) / cadre.l + d[0], ((y - PY) * g + PY - cadre.y) / cadre.h + d[1]];
        },
        photographier: () => { dessiner(); return toile.toDataURL('image/webp', 0.8); },
        montrer: (v) => { visible = v; if (v) moteur.reveiller(); },
        pauser: (v) => { pause = v; moteur.reveiller(); },
        fixer: (x) => { cam.x.x = vise.x = x * AMPLE; avance.x = but; avance.v = 0; },
        eclairer: (x, y) => { lant.x.x = lantVise.x = x; lant.y.x = lantVise.y = y; lant.f.x = lantBut = 1; moteur.reveiller(); },
    };
}

/* ======================= la section du site : fiche, réglages, chambres, titre dans le ciel ======================= */
const bloc = document.querySelector('[data-piece]');
const telephone = window.matchMedia('(max-width: 760px)').matches;

/** Attend que l'élément soit à l'écran, ou sur le point d'y entrer : rien n'est chargé avant. */
const approche = (el) => new Promise((suite) => {
    const guet = new IntersectionObserver(([e]) => {
        if (!e.isIntersecting) return;
        guet.disconnect();
        suite();
    }, { rootMargin: '90px' });
    guet.observe(el);
});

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

/** L'heure qu'il est là-haut : hauteur du soleil sur place, calculée dans le navigateur, sans rien demander au visiteur. */
function heureLaHaut(lieu, d = new Date()) {
    const r = Math.PI / 180;
    const j = d.getTime() / 86400000 - 10957.5;
    const g = (357.529 + 0.98560028 * j) * r;
    const l = (280.459 + 0.98564736 * j + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * r;
    const decl = Math.asin(Math.sin(23.439 * r) * Math.sin(l));
    const asc = Math.atan2(Math.cos(23.439 * r) * Math.sin(l), Math.cos(l));
    const angle = ((18.697374558 + 24.06570982441908 * j) * 15 + lieu.longitude) * r - asc;
    const haut = Math.asin(Math.sin(lieu.latitude * r) * Math.sin(decl) + Math.cos(lieu.latitude * r) * Math.cos(decl) * Math.cos(angle)) / r;
    if (haut < -7) return 3;
    if (haut > 9) return 1;
    return Math.sin(angle) < 0 ? 0 : 2;
}

/** Un réglage à cases fait par la scène (les chambres) : mêmes classes et même comportement que les cases du socle. */
function groupeChambres(noms, piles, nom) {
    const cases = noms.map((n, i) => el('label', { class: 'piece-case', 'data-actif': i === 0 }, el('input', { type: 'radio', name: 'piece-chambre', value: String(i), autocomplete: 'off', checked: i === 0 }), el('span', { class: 'piece-case-nom', texte: n })));
    const racine = el('fieldset', { class: 'piece-cases', 'data-reglage': '3', 'data-n': String(noms.length) },
        el('legend', { class: 'piece-cases-nom', texte: nom }),
        el('div', { class: 'piece-cases-rangee' }, el('span', { class: 'piece-cases-fond' }), ...cases),
        el('div', { class: 'piece-chambre-pile', 'aria-live': 'polite' }, ...piles));
    const lignes = [...racine.querySelectorAll('.piece-chambre-pile > *')];
    const marquer = (i) => {
        cases.forEach((c, k) => { c.toggleAttribute('data-actif', k === i); c.querySelector('input').checked = k === i; });
        lignes.forEach((l, k) => { l.toggleAttribute('data-actif', k === i); l.setAttribute('aria-hidden', String(k !== i)); });
    };
    marquer(0);
    return { racine, cases, marquer };
}

async function monter() {
    const place = bloc.querySelector('.piece-scene');
    const secours = place.querySelector('.piece-secours');
    const fiche = bloc.querySelector('.piece-fiche');
    const titreSite = fiche.querySelector('.section-title');
    const section = bloc.closest('section');
    const choix = { heure: -1, temps: 0, chambre: 0 };
    let vue = null;
    let pause = null;
    let aller = () => {};
    bloc.dataset.lieu = 'dehors';

    // les deux réglages écrits par le socle : l'heure (étapes) et le temps (second réglage)
    bloc.addEventListener('piece:reglage', (e) => { choix.heure = e.detail.etape; vue?.moteur.regler(choix.heure); });
    bloc.addEventListener('piece:second', (e) => {
        choix.temps = e.detail.cas;
        vue?.moteur.regler2(choix.temps);
        if (pause) pause.hidden = choix.temps === 0;
    });

    await approche(place);
    const donnees = await (await fetch(new URL('media/calques.json', import.meta.url))).json();
    const { reperes: rep, libelles: lib, chambres: ch } = donnees;
    const adresses = {};
    for (const n of ['montagne', 'foret_lisiere', 'sol', 'fraiche', 'lumiere', 'nuages', 'pres', 'vitres', 'sapin']) {
        adresses[n] = new URL(`media/${telephone && donnees.petits.includes(n) ? 'petit/' : ''}${n}.webp`, import.meta.url).href;
    }

    // le décor : la toile, le titre à dessiner dans le ciel, la maison et ses fenêtres à toucher, la pause
    const toile = el('canvas', { class: 'calques-toile', role: 'img', 'aria-label': secours.querySelector('img').alt });
    const texte = titreSite.textContent.trim();
    const espaces = [...texte].flatMap((c, i) => (c === ' ' ? [i] : []));
    const coupe = espaces.length ? espaces.reduce((a, b) => (Math.abs(b - texte.length / 2) < Math.abs(a - texte.length / 2) ? b : a)) : texte.length;
    const titre = el('div', { class: 'calques-titre', 'aria-hidden': 'true' }, el('span', { texte: texte.slice(0, coupe + 1) }), el('span', { texte: texte.slice(coupe + 1) }));
    const maison = el('button', { class: 'calques-maison', type: 'button', tabindex: '-1', 'aria-hidden': 'true' });
    const zones = [0, 1, 2].map(() => el('button', { class: 'calques-fenetre', type: 'button', tabindex: '-1', 'aria-hidden': 'true' }));
    pause = el('button', { class: 'calques-pause', type: 'button', hidden: true, 'aria-pressed': 'false' });
    const cadre = el('div', { class: 'calques-cadre' }, toile, titre, maison, ...zones, pause);

    // la fiche : un bouton vers les chambres, et la vue des chambres (même place que les réglages)
    const entrer = el('button', { class: 'piece-bouton piece-entrer', type: 'button', texte: lib.entrer });
    const piles = ch.items.map((c) => el('div', {}, el('p', { class: 'piece-prix', texte: c.prix }), el('p', { texte: c.texte }), el('p', { class: 'piece-detail', texte: c.detail })));
    const chambres = groupeChambres(ch.items.map((c) => c.nom), piles, ch.nom);
    const reculer = el('button', { class: 'piece-bouton', type: 'button', texte: lib.reculer });
    const pres = el('div', { class: 'piece-pres', inert: true }, el('p', { class: 'piece-pres-titre', texte: ch.titre }), chambres.racine,
        el('div', { class: 'piece-actions' }, el('a', { class: 'piece-bouton piece-bouton-plein', href: lib.reserverUrl, texte: lib.reserver }), reculer));
    fiche.append(entrer, pres);

    place.append(cadre); // au-dessus de l'image de secours, transparente jusqu'à ce que la scène soit prête
    const maintenant = heureLaHaut(donnees.lieu);
    const ici = el('span', { class: 'piece-case-ici', texte: lib.ici });
    bloc.querySelectorAll('.piece-cases[data-reglage="1"] .piece-case-nom')[maintenant]?.append(ici);

    vue = await creer(toile, adresses, rep);
    if (choix.heure < 0) choix.heure = maintenant;
    vue.moteur.regler(choix.heure, true);
    vue.moteur.regler2(choix.temps, true);

    /* ---------- dehors, ou devant la maison ---------- */
    const dehors = [fiche.querySelector('.piece-texte'), ...fiche.querySelectorAll('.piece-cases:not([data-reglage="3"])'), entrer].filter(Boolean);
    aller = (devant, clavier) => {
        bloc.dataset.lieu = devant ? 'pres' : 'dehors';
        for (const n of dehors) n.inert = devant;
        pres.inert = !devant;
        vue.chambre(devant ? choix.chambre : -1);
        vue.survoler(-1);
        vue.approcher(devant);
        poserZones();
        if (clavier) (devant ? chambres.cases[choix.chambre].querySelector('input') : entrer).focus({ preventScroll: true });
    };
    entrer.addEventListener('click', () => aller(true, true));
    reculer.addEventListener('click', () => aller(false, true));
    maison.addEventListener('click', () => aller(true, false));
    section.addEventListener('keydown', (e) => { if (e.key === 'Escape' && bloc.dataset.lieu === 'pres') aller(false, true); });
    chambres.cases.forEach((c, i) => {
        c.querySelector('input').addEventListener('change', () => { choix.chambre = i; chambres.marquer(i); vue.chambre(i); });
        c.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') vue.survoler(i); });
        c.addEventListener('pointerleave', () => vue.survoler(-1));
    });
    zones.forEach((z, i) => {
        z.addEventListener('click', () => chambres.cases[i].querySelector('input').click());
        z.addEventListener('pointerenter', () => vue.survoler(i));
        z.addEventListener('pointerleave', () => vue.survoler(-1));
    });

    /* la maison et ses trois fenêtres se touchent directement dans la scène */
    function poserZones() {
        const w = cadre.clientWidth;
        const h = cadre.clientHeight;
        const [mx0, my0, mx1, my1] = rep.maison;
        const [x0, y0] = vue.place(mx0, my0, false);
        const [x1, y1] = vue.place(mx1, my1, false);
        maison.style.setProperty('--zx', `${x0 * w}px`);
        maison.style.setProperty('--zy', `${y0 * h}px`);
        maison.style.setProperty('--zl', `${(x1 - x0) * w}px`);
        maison.style.setProperty('--zh', `${(y1 - y0) * h}px`);
        zones.forEach((z, i) => {
            const [x, y] = vue.place(...rep.fenetres[i], true);
            z.style.setProperty('--zx', `${x * w}px`);
            z.style.setProperty('--zy', `${y * h}px`);
        });
    }

    /* ---------- le titre : le vrai titre reste dans la fiche (lu, sélectionnable) ; la scène le dessine dans le ciel pour que les sommets passent devant ---------- */
    const plume = document.createElement('canvas');
    const dessinerTitre = () => {
        const d = Math.min(Math.min(devicePixelRatio || 1, 1.5) * 2, Math.max(1, 2600 / cadre.clientWidth)); // dessiné plus grand, puis réduit : bords des lettres lisses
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
        for (const ligne of titre.children) {
            const b = ligne.getBoundingClientRect();
            const m = p.measureText(ligne.textContent);
            p.fillText(ligne.textContent, b.left - c.left, b.top - c.top + (b.height - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent);
        }
        vue.titre(plume);
    };
    const cadrer = () => {
        vue.moteur.poser();
        if (!vue.tailler(cadre.clientWidth, cadre.clientHeight)) return;
        dessinerTitre();
        poserZones();
        vue.dessiner();
    };

    const etatPause = (v) => {
        pause.setAttribute('aria-pressed', String(v));
        pause.setAttribute('aria-label', v ? lib.reprise : lib.pause);
        vue.pauser(v);
    };
    pause.addEventListener('click', () => etatPause(pause.getAttribute('aria-pressed') !== 'true'));

    await document.fonts.load(`80px ${getComputedStyle(titre).fontFamily}`);
    dessinerTitre();
    poserZones();
    aller(false, false);
    etatPause(reduit);
    pause.hidden = choix.temps === 0;
    // l'heure vraie : la case « en ce moment » est choisie au départ, sauf si le visiteur a déjà choisi
    const cible = bloc.querySelectorAll('.piece-cases[data-reglage="1"] input')[choix.heure];
    if (cible && !cible.checked) { cible.checked = true; cible.dispatchEvent(new Event('change', { bubbles: true })); }

    cadre.dataset.pret = '';
    const visible = new IntersectionObserver(([e]) => vue.montrer(e.isIntersecting));
    visible.observe(cadre);
    const observer = new ResizeObserver(cadrer);
    observer.observe(cadre);
    // le défilement ne fait qu'accompagner la sortie : la vue s'élève un peu, sans jamais retenir la page
    let enVue = false;
    new IntersectionObserver(([e]) => { enVue = e.isIntersecting; }).observe(cadre);
    window.addEventListener('scroll', () => {
        if (!enVue) return;
        const b = cadre.getBoundingClientRect();
        vue.defiler(Math.min(1, Math.max(0, -b.top / b.height)));
    }, { passive: true });
    toile.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        observer.disconnect();
        visible.disconnect();
        cadre.replaceWith(secours);
        bloc.dataset.signature = 'secours';
    }, { once: true });

    // l'image de secours s'efface une fois la scène fondue par-dessus ; mouvement réduit : tout de suite
    if (!reduit) await new Promise((suite) => { setTimeout(suite, 760); });
    secours.remove();
    bloc.dataset.signature = 'prete';
}

if (bloc) {
    monter().catch(() => {
        bloc.querySelector('.calques-cadre')?.remove();
        bloc.dataset.signature = 'secours'; // pas de WebGL2 ou erreur : image de secours et liste des étapes
    });
}

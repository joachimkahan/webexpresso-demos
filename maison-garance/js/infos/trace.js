/* Infos pratiques, version « trace » (LOT-152) : cadre le plan sur les repères, l'atelier, les trajets et leurs noms ; pose
   --trace-echelle (unités du plan par pixel d'écran) pour que noms, points et traits gardent leur taille à l'écran ; range les noms
   des repères sans chevauchement, hors de la légende ; marque la ligne d'horaires du jour ; dessine les trajets une seule fois à
   l'arrivée du bloc. Sans ce script, le plan entier se lit, noms sous les points, traits déjà tracés. Aucune phrase écrite ici. */
import { heureDuSite } from '../horaires.js';

const MARGE = 48;          // pixels d'écran gardés autour des repères et de leurs noms (au plus 6 % de la largeur du cadre)
const ESPACE = 4;          // pixels d'écran entre deux noms

function points(liste) {
    return (liste || '').trim().split(/\s+/).map((p) => p.split(',').map(Number)).filter((p) => p.length === 2 && p.every(Number.isFinite));
}

/* Rectangle utile du plan : repères, atelier, trajets. */
function zoneUtile(svg) {
    const xs = [], ys = [];
    svg.querySelectorAll('.practical-info-trace-nom').forEach((t) => { xs.push(+t.dataset.x); ys.push(+t.dataset.y); });
    svg.querySelectorAll('.plan-trajet').forEach((l) => points(l.getAttribute('points')).forEach(([x, y]) => { xs.push(x); ys.push(y); }));
    if (!xs.length) return null;
    return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

/* viewBox qui montre la zone en entier dans la partie nette du cadre : hors du bord gauche fondu et au-dessus de la légende quand elle
   est posée sur le plan ; recalée dans le plan pour en montrer le moins possible de bord. */
function cadrer(figure, svg, plan, zone) {
    // tailles de mise en page (clientWidth) et non getBoundingClientRect : une capture d'écran ou un zoom du navigateur change
    // l'échelle visuelle sans changer le cadre, et fausserait tout le cadrage
    const l = svg.clientWidth, h = svg.clientHeight;
    if (!l || !h) return null;
    const retrait = parseFloat(getComputedStyle(figure).getPropertyValue('--trace-retrait')) || 0;
    const legende = figure.querySelector('figcaption');
    // la légende posée sur le plan (grand écran) réserve le bas du cadre ; sous le plan (téléphone), elle ne réserve rien
    const dessus = legende && legende.offsetHeight ? legende.offsetTop : Infinity;
    const bas = dessus < h ? h - dessus + ESPACE : 0;
    const marge = Math.min(MARGE, l * 0.06);
    // grand écran (bord gauche fondu) : le plan va jusqu'au bord de la fenêtre ; ses repères s'arrêtent à la marge du conteneur
    const conteneur = parseFloat(getComputedStyle(figure).getPropertyValue('--container-max')) || 0;
    const bord = retrait && conteneur ? Math.min(Math.max((document.documentElement.clientWidth - conteneur) / 2, l * 0.06), l * 0.18) : 0;
    const gauche = l * retrait + marge, droite = l - Math.max(marge, bord), haut = marge, fond = h - Math.max(marge, bas);
    const zl = Math.max(zone.x1 - zone.x0, 1), zh = Math.max(zone.y1 - zone.y0, 1);
    const echelle = Math.min(Math.max(droite - gauche, 40) / zl, Math.max(fond - haut, 40) / zh);   // pixels par unité du plan
    const vl = l / echelle, vh = h / echelle;
    // la zone se centre dans la partie utile, puis le cadre se recale dans le plan sans jamais la couper
    const cx = (zone.x0 + zone.x1) / 2 - ((gauche + droite) / 2) / echelle;
    const cy = (zone.y0 + zone.y1) / 2 - ((haut + fond) / 2) / echelle;
    const recaler = (v, taille, total, min, max) => Math.min(Math.max(taille <= total ? Math.min(Math.max(v, 0), total - taille) : v, min), max);
    const x = recaler(cx, vl, plan.l, zone.x1 - droite / echelle, zone.x0 - gauche / echelle);
    const y = recaler(cy, vh, plan.h, zone.y1 - fond / echelle, zone.y0 - haut / echelle);
    svg.setAttribute('viewBox', `${x.toFixed(1)} ${y.toFixed(1)} ${vl.toFixed(1)} ${vh.toFixed(1)}`);
    // partie où un nom reste lisible : ni sous le fondu, ni sous la légende, ni contre le bord
    const pas = Math.min(ESPACE * 2, marge) / echelle;
    return { echelle: 1 / echelle, x: x + l * retrait / echelle + pas, y: y + pas, l: vl * (1 - retrait) - 2 * pas, h: (h - bas) / echelle - 2 * pas };
}

function chevauche(a, b) {
    return a.x < b.x + b.l && b.x < a.x + a.l && a.y < b.y + b.h && b.y < a.y + a.h;
}

/* Raccourcit une ligne trop longue pour un plan, au dernier mot entier. */
function court(texte, n = 26) {
    if (texte.length <= n) return texte;
    const coupe = texte.slice(0, n).replace(/[\s,;:.(]+\S*$/, '');
    return `${coupe || texte.slice(0, n)}…`;
}

/* Coupe un nom long en deux lignes (« Bus 170, arrêt … », « Métro Hoche (ligne 5) ») ; chaque ligne reste courte. */
function couper(texte) {
    const libelle = texte.querySelector('.practical-info-trace-libelle');
    if (!libelle || libelle.dataset.coupe) return;
    libelle.dataset.coupe = '1';
    const m = libelle.textContent.length >= 16 && /^(.{4,}?)(?:,\s+|\s+(?=\())(.+)$/.exec(libelle.textContent);
    if (!m) {
        libelle.textContent = court(libelle.textContent);
        return;
    }
    const suite = libelle.cloneNode(false);
    libelle.textContent = court(m[1]);
    suite.textContent = court(m[2]);
    suite.setAttribute('dy', '1.2em');
    suite.setAttribute('x', texte.dataset.x);
    libelle.after(suite);
}

/* Place chaque nom autour de son point (dessous, dessus, à droite, à gauche) : le premier qui ne chevauche rien et reste visible.
   Le décalage s'écrit en em (attribut dy) : il reste juste si la police change après coup. Renvoie l'union des noms placés. */
function ranger(svg, vue, e) {
    const noms = [...svg.querySelectorAll('.practical-info-trace-nom')];
    const r = 9 * e;
    const occupes = noms.map((t) => ({ x: +t.dataset.x - r, y: +t.dataset.y - r, l: 2 * r, h: 2 * r }));
    // l'atelier d'abord, puis les repères d'où part un trajet, puis les autres
    const departs = new Set([...svg.querySelectorAll('.plan-trajet')].map((l) => l.dataset.trajet));
    const rang = (t) => (t.dataset.nom === 'atelier' ? 0 : departs.has(t.dataset.nom) ? 1 : 2);
    const union = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity, vide: false };
    noms.slice().sort((a, b) => rang(a) - rang(b)).forEach((t) => {
        const x = +t.dataset.x, y = +t.dataset.y;
        const suites = [...t.querySelectorAll('tspan')].slice(1);
        const lignes = suites.reduce((n, s) => n + (parseFloat(s.getAttribute('dy')) || 0), 0);   // hauteur des lignes suivantes, en em
        const essais = [
            ['middle', 0, r + e, 0.95], ['middle', 0, -r - e, -(0.3 + lignes)],
            ['start', r + 4 * e, 0, 0.35 - lignes / 2], ['end', -r - 4 * e, 0, 0.35 - lignes / 2]];
        const poser = ([ancre, dx, dy, em]) => {
            t.setAttribute('text-anchor', ancre);
            t.setAttribute('x', x + dx);
            suites.forEach((s) => { if (s.hasAttribute('x')) s.setAttribute('x', x + dx); });
            t.setAttribute('y', y + dy);
            t.setAttribute('dy', `${em.toFixed(2)}em`);
            const b = t.getBBox();
            return { x: b.x - ESPACE * e, y: b.y - ESPACE * e, l: b.width + 2 * ESPACE * e, h: b.height + 2 * ESPACE * e };
        };
        let retenu = null;
        if (union.vide) return;
        for (const essai of essais) {
            const boite = poser(essai);
            // texte pas encore mis en page (section au rendu différé) : mesure inutilisable, on recommencera
            if (boite.l <= 2 * ESPACE * e || boite.h <= 2 * ESPACE * e) {
                union.vide = true;
                return;
            }
            const dedans = boite.x >= vue.x && boite.y >= vue.y && boite.x + boite.l <= vue.x + vue.l && boite.y + boite.h <= vue.y + vue.h;
            const libre = occupes.every((o, i) => noms[i] === t || !chevauche(boite, o));
            const score = (dedans ? 2 : 0) + (libre ? 1 : 0);
            if (!retenu || score > retenu.score) retenu = { essai, boite, score };
            if (score === 3) break;
        }
        if (retenu.essai !== essais[essais.length - 1]) retenu.boite = poser(retenu.essai);
        occupes.push(retenu.boite);
        union.x0 = Math.min(union.x0, retenu.boite.x);
        union.y0 = Math.min(union.y0, retenu.boite.y);
        union.x1 = Math.max(union.x1, retenu.boite.x + retenu.boite.l);
        union.y1 = Math.max(union.y1, retenu.boite.y + retenu.boite.h);
    });
    return union;
}

/* Ligne d'horaires du jour : les lignes lues par horaires.js suivent l'ordre des lignes écrites quand elles sont aussi nombreuses. */
function marquerJour(texte) {
    try {
        const donnees = JSON.parse(texte.dataset.horaires);
        const lignes = texte.querySelectorAll('.practical-info-trace-horaires > li');
        if (!donnees.semaine || donnees.semaine.length !== lignes.length) return;
        const jour = heureDuSite(donnees.fuseau, new URLSearchParams(window.location.search).get('maintenant')).jour;
        const n = donnees.semaine.findIndex((l) => l.jours.includes(jour));
        if (n >= 0) lignes[n].setAttribute('aria-current', 'date');
    } catch (erreur) { /* horaires illisibles : rien à marquer */ }
}

export function init(section) {
    const texte = section.querySelector('[data-horaires]');
    if (texte) marquerJour(texte);
    const figure = section.querySelector('[data-trace-plan]');
    const svg = figure && figure.querySelector('svg');
    if (!svg) return;
    const plan = { l: +svg.dataset.largeur || 1000, h: +svg.dataset.hauteur || 700 };
    const zone = zoneUtile(svg);
    const trajets = [...svg.querySelectorAll('.plan-trajet')];
    svg.querySelectorAll('.practical-info-trace-nom').forEach(couper);

    // Deux passes : cadrer sur les points, ranger les noms, puis recadrer sur les points et les noms s'ils débordent. On ne mesure
    // que dans un cadre stable et vraiment rendu : un sous-arbre sauté par content-visibility garde des styles périmés, et une capture
    // d'écran réduit un instant la page à 1 × 1 px ; mesurer à ce moment-là réduirait le plan à un timbre aux noms empilés.
    let essais = 0, attente = 0, applique = '';
    const taille = () => `${svg.clientWidth}x${svg.clientHeight}`;
    const plusTard = () => {
        if (essais >= 60 || attente) return;
        essais += 1;
        attente = window.setTimeout(() => { attente = 0; mettreAJour(); }, 250);
    };
    const mettreAJour = () => {
        const l = svg.clientWidth, h = svg.clientHeight;
        if (l < 120 || h < 80 || (figure.checkVisibility && !figure.checkVisibility({ contentVisibilityAuto: true }))) {
            if (!applique) plusTard();
            return;
        }
        let z = zone;
        for (let passe = 0; z && passe < 2; passe += 1) {
            const vue = cadrer(figure, svg, plan, z);
            const u = vue && (svg.style.setProperty('--trace-echelle', vue.echelle.toFixed(3)), ranger(svg, vue, vue.echelle));
            if (!u || u.vide) {
                svg.style.removeProperty('--trace-echelle');
                svg.setAttribute('viewBox', `0 0 ${plan.l} ${plan.h}`);
                applique = '';
                plusTard();
                return;
            }
            applique = taille();
            if (u.x0 >= vue.x && u.y0 >= vue.y && u.x1 <= vue.x + vue.l && u.y1 <= vue.y + vue.h) return;
            // les noms débordent : on élargit la zone d'eux seulement (au plus du double de la zone des points, garde-fou)
            const zl = zone.x1 - zone.x0, zh = zone.y1 - zone.y0;
            z = { x0: Math.max(Math.min(zone.x0, u.x0), zone.x0 - zl / 2), y0: Math.max(Math.min(zone.y0, u.y0), zone.y0 - zh / 2),
                  x1: Math.min(Math.max(zone.x1, u.x1), zone.x1 + zl / 2), y1: Math.min(Math.max(zone.y1, u.y1), zone.y1 + zh / 2) };
        }
    };
    // recadrage demandé (police chargée, rendu levé, taille changée) : seulement quand le cadre est resté stable 200 ms
    let pause = 0;
    const demander = (force) => {
        window.clearTimeout(pause);
        pause = window.setTimeout(() => { if (force || taille() !== applique) mettreAJour(); }, 200);
    };
    mettreAJour();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => demander(true));
    section.addEventListener('contentvisibilityautostatechange', (ev) => { if (!ev.skipped) demander(false); });
    // main.js lève le rendu différé de toute la page (classe rendu-complet) quand elle est calme : on recadre alors une fois
    if (!document.documentElement.classList.contains('rendu-complet') && 'MutationObserver' in window) {
        const mo = new MutationObserver(() => {
            if (!document.documentElement.classList.contains('rendu-complet')) return;
            mo.disconnect();
            demander(true);
        });
        mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    }
    if ('ResizeObserver' in window) new ResizeObserver(() => demander(false)).observe(figure);

    // à l'arrivée du bloc : cadrage refait (le rendu de la section a pu être différé), puis tracé une seule fois ; en mouvement
    // réduit ou sans observateur, tout est déjà tracé
    const arriver = (l) => l.classList.add('est-arrive');
    const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!('IntersectionObserver' in window)) {
        trajets.forEach(arriver);
        return;
    }
    const anime = !reduit && trajets.length > 0;
    if (anime) {
        trajets.forEach((l, i) => {
            l.setAttribute('pathLength', '1');
            l.style.setProperty('--trace-i', String(i));
            l.addEventListener('transitionend', () => arriver(l), { once: true });
        });
        section.classList.add('trace-pret');
    } else {
        trajets.forEach(arriver);
    }
    const io = new IntersectionObserver((entrees) => {
        if (!entrees.some((x) => x.isIntersecting)) return;
        io.disconnect();
        demander(false);
        if (!anime) return;
        requestAnimationFrame(() => section.classList.add('trace-dessine'));
        // filet de sécurité : si une transition ne se termine pas (onglet caché), la flèche paraît quand même
        window.setTimeout(() => trajets.forEach(arriver), trajets.length * 700 + 1600);
    }, { threshold: 0.2 });
    io.observe(figure);
}

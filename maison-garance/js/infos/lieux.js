/* Infos pratiques, version lieux (LOT-152, maquette 7) : un seul lieu choisi à la fois (boutons aria-pressed, flèches, Début, Fin) ;
   sa fiche apparaît, son repère s'allume et le plan glisse pour le garder en vue. L'état de chaque lieu (ouvert, fermé, sur
   rendez-vous, hors saison, fermeture datée) se calcule avec les fonctions de horaires.js, dans le fuseau du site
   (?maintenant=AAAA-MM-JJThh:mm pour les essais). Les textes viennent des attributs data-* posés par le gabarit. */
import { heureDuSite, etatDuJour, statut } from '../horaires.js';

export function init(section) {
    const racine = section.querySelector('.practical-info-lieux');
    if (!racine) return;
    let ui = {};
    try { ui = JSON.parse(racine.dataset.lieuxUi || '{}'); } catch (e) { ui = {}; }
    const simulee = new URLSearchParams(window.location.search).get('maintenant');
    const choix = [...racine.querySelectorAll('.practical-info-lieux-choix')];
    const fiches = [...racine.querySelectorAll('.practical-info-lieux-fiche[data-lieu]')];
    const points = [...racine.querySelectorAll('.practical-info-lieux-point')];
    const carte = racine.querySelector('.practical-info-lieux-carte');
    const glisse = racine.querySelector('[data-glisse]');
    const bascule = racine.querySelector('.practical-info-lieux-bascule');
    const langue = document.documentElement.lang || 'fr';
    let actif = fiches[0] ? fiches[0].dataset.lieu : null;

    /* ---------- état de chaque lieu ---------- */
    const nomDuMois = (n) => new Intl.DateTimeFormat(langue, { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2000, n - 1, 1)));
    const enSaison = (s, m) => !s || (s.start <= s.end ? m >= s.start && m <= s.end : m >= s.start || m <= s.end);
    function etatDuLieu(d, maintenant) {
        const mois = Number(maintenant.date.slice(5, 7));
        if (!enSaison(d.saison, mois)) {
            return { genre: 'ferme', texte: (racine.dataset.horsSaison || ui.jourFerme || '').replace('{mois}', nomDuMois(d.saison.start)) };
        }
        if (d.rdv && etatDuJour(d, maintenant.date).genre !== 'fermeture') {
            return { genre: 'rdv', texte: racine.dataset.surRdv || ui.jourRendezVous || '' };
        }
        return statut(d, ui, maintenant);
    }
    const donnees = new Map();
    fiches.forEach((f) => {
        try { donnees.set(f, JSON.parse(f.dataset.lieuHoraires)); } catch (e) { /* lieu sans horaires lisibles : pas d'état */ }
    });
    function rafraichir() {
        fiches.forEach((f) => {
            const d = donnees.get(f);
            // sans horaires, ni rendez-vous, ni saison (un départ de sentier, un point de vue) : on n'annonce ni ouvert ni fermé
            if (!d || !d.semaine || (!d.semaine.length && !d.rdv && !d.saison)) return;
            const maintenant = heureDuSite(d.fuseau, simulee);
            const e = etatDuLieu(d, maintenant);
            const ligne = f.querySelector('[data-lieu-etat]');
            if (ligne) { ligne.textContent = e.texte; ligne.dataset.etat = e.genre; }
            const bouton = choix.find((b) => b.dataset.lieu === f.dataset.lieu);
            if (bouton) {
                bouton.dataset.etat = e.genre;
                const t = bouton.querySelector('[data-lieu-etat]');
                if (t) t.textContent = e.texte;
            }
            // fermetures datées déjà passées : retirées de la fiche (même ordre que les données)
            const liste = f.querySelector('.practical-info-lieux-fermetures');
            if (liste) {
                liste.querySelectorAll('[data-fermeture]').forEach((li) => {
                    const ferm = (d.fermetures || [])[Number(li.dataset.fermeture)];
                    li.hidden = Boolean(ferm && ferm.au < maintenant.date);
                });
                liste.hidden = !liste.querySelector('li:not([hidden])');
            }
        });
    }

    /* ---------- cadrage du plan : le lieu choisi reste en vue ---------- */
    function cadrer() {
        if (!carte || !glisse) return;
        const vb = carte.viewBox.baseVal;
        const r = carte.getBoundingClientRect();
        if (!vb || !vb.width || !r.width || !r.height) return;
        const echelle = Math.max(r.width / vb.width, r.height / vb.height);
        carte.style.setProperty('--lieux-k', (1 / echelle).toFixed(3));
        const vu = { l: r.width / echelle, h: r.height / echelle };
        const borne = (v, vis, total) => Math.min(Math.max(v, vis / 2), total - vis / 2);
        const p = points.find((x) => x.dataset.lieu === actif);
        let tx = 0, ty = 0;
        if (p) {
            tx = vb.width / 2 - borne(Number(p.dataset.x), vu.l, vb.width);
            ty = vb.height / 2 - borne(Number(p.dataset.y), vu.h, vb.height);
        }
        glisse.style.setProperty('--pil-glisse', `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px)`);
    }
    // étiquette à gauche du repère quand il est dans la partie droite du plan (elle sortirait du cadre)
    if (carte) {
        const largeur = carte.viewBox.baseVal.width;
        points.forEach((p) => {
            if (Number(p.dataset.x) > largeur * 0.62) {
                const t = p.querySelector('.practical-info-lieux-etiquette');
                if (t) { t.setAttribute('x', '-15'); t.setAttribute('text-anchor', 'end'); }
            }
        });
    }

    /* ---------- choix d'un lieu ---------- */
    // rangée qui défile (téléphone) : le lieu choisi est ramené entier dans la rangée, sans faire défiler la page
    const reduit = window.matchMedia('(prefers-reduced-motion: reduce)');
    function montrer(b, doux) {
        const rangee = b.closest('.practical-info-lieux-choix-liste');
        if (!rangee || rangee.scrollWidth <= rangee.clientWidth + 1) return;
        const r = b.parentElement.getBoundingClientRect();
        const c = rangee.getBoundingClientRect();
        const marge = parseFloat(getComputedStyle(rangee).paddingInlineStart) || 0;
        let dx = 0;
        if (r.left < c.left + marge) dx = r.left - c.left - marge;
        else if (r.right > c.right - marge) dx = r.right - c.right + marge;
        if (dx) rangee.scrollBy({ left: dx, behavior: doux && !reduit.matches ? 'smooth' : 'auto' });
    }
    function choisir(id, focus = false, doux = true) {
        if (!fiches.some((f) => f.dataset.lieu === id)) return;
        actif = id;
        choix.forEach((b) => {
            const oui = b.dataset.lieu === id;
            b.setAttribute('aria-pressed', oui ? 'true' : 'false');
            if (oui && focus) b.focus({ preventScroll: true });
            if (oui) montrer(b, doux);
        });
        fiches.forEach((f) => {
            const oui = f.dataset.lieu === id;
            f.classList.toggle('is-actif', oui);
            if (choix.length) f.inert = !oui;
        });
        points.forEach((p) => p.classList.toggle('is-actif', p.dataset.lieu === id));
        cadrer();
    }
    choix.forEach((b, i) => {
        b.addEventListener('click', () => choisir(b.dataset.lieu));
        b.addEventListener('keydown', (e) => {
            const n = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: choix.length - 1 }[e.key];
            if (n === undefined) return;
            e.preventDefault();
            choisir(choix[(n + choix.length) % choix.length].dataset.lieu, true);
        });
    });
    points.forEach((p) => p.addEventListener('click', () => {
        if (choix.length) choisir(p.dataset.lieu);
    }));
    if (bascule) {
        bascule.addEventListener('click', () => {
            const ouvert = bascule.getAttribute('aria-expanded') !== 'true';
            bascule.setAttribute('aria-expanded', ouvert ? 'true' : 'false');
            racine.classList.toggle('plan-ouvert', ouvert);
            cadrer();
        });
    }

    rafraichir();
    const depart = fiches.find((f) => window.location.hash === `#${f.id}`);
    racine.classList.add('is-pret');
    choisir(depart ? depart.dataset.lieu : actif, false, false);
    if (carte && 'ResizeObserver' in window) new ResizeObserver(cadrer).observe(carte);
    // la rangée devient défilante en passant au téléphone (rotation, fenêtre réduite) : le lieu choisi y reste entier
    const rangee = racine.querySelector('.practical-info-lieux-choix-liste');
    if (rangee && 'ResizeObserver' in window) {
        new ResizeObserver(() => {
            const b = choix.find((x) => x.dataset.lieu === actif);
            if (b) montrer(b, false);
        }).observe(rangee);
    }
    // le glissement du plan ne s'anime qu'une fois la section posée (pas au chargement)
    window.requestAnimationFrame(() => window.requestAnimationFrame(() => racine.classList.add('is-anime')));
    if (!simulee) {
        const minuteSuivante = () => window.setTimeout(() => { rafraichir(); minuteSuivante(); }, 60000 - (Date.now() % 60000) + 50);
        minuteSuivante();
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') rafraichir(); });
    }
}

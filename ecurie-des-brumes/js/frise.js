/**
 * frise.js : frises du LOT-148, chargé à l'approche ([data-frise]).
 * - epoques : piste en défilement natif à arrêts ; marque (aria-current) l'onglet de la période visible, boutons précédent / suivant
 *   (aria-disabled aux extrémités), flèches / Début / Fin au clavier quand la piste a le focus ; les onglets restent des liens d'ancre
 *   (sans script : défilement natif), le script les fait défiler dans la piste seule, sans bouger la page. Un onglet dont le texte
 *   commence par une année (« 1921–1949 ») n'affiche que cette année de début.
 * - annees : bande d'onglets (rôle tablist) qui ouvre la fiche de l'année ; flèches gauche / droite, Origine, Fin ; boutons précédent /
 *   suivant. Sans script, toutes les fiches se lisent à la suite : les `hidden` n'existent que depuis ce script.
 * Le défilement est instantané sous prefers-reduced-motion. Aucune présentation ici : états portés par des attributs.
 */

const reduit = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const comportement = () => (reduit() ? 'auto' : 'smooth');

function lierEpoques(bloc) {
    const piste = bloc.querySelector('[data-frise-piste]');
    if (!piste) return;
    const epoques = Array.from(piste.querySelectorAll('[data-frise-epoque]'));
    const onglets = Array.from(bloc.querySelectorAll('[data-frise-onglet]'));
    const precedent = bloc.querySelector('[data-frise-precedent]');
    const suivant = bloc.querySelector('[data-frise-suivant]');
    let courant = 0;

    onglets.forEach((a) => {
        const debut = /^\s*(\d{3,4})\b/.exec(a.textContent);
        if (debut && /\D\s*\d/.test(a.textContent)) a.textContent = debut[1];
    });

    const marquer = (i) => {
        courant = i;
        onglets.forEach((a, k) => {
            if (k === i) a.setAttribute('aria-current', 'true');
            else a.removeAttribute('aria-current');
        });
        if (precedent) precedent.setAttribute('aria-disabled', String(i === 0));
        if (suivant) suivant.setAttribute('aria-disabled', String(i === epoques.length - 1));
    };
    const aller = (i) => {
        i = Math.max(0, Math.min(epoques.length - 1, i));
        piste.scrollTo({ left: epoques[i].offsetLeft - piste.offsetLeft, behavior: comportement() });
    };

    if (precedent) precedent.addEventListener('click', () => { if (precedent.getAttribute('aria-disabled') !== 'true') aller(courant - 1); });
    if (suivant) suivant.addEventListener('click', () => { if (suivant.getAttribute('aria-disabled') !== 'true') aller(courant + 1); });
    onglets.forEach((a, k) => a.addEventListener('click', (e) => { e.preventDefault(); aller(k); }));
    piste.addEventListener('keydown', (e) => {
        if (e.target !== piste) return;
        let cible = null;
        if (e.key === 'ArrowRight') cible = courant + 1;
        else if (e.key === 'ArrowLeft') cible = courant - 1;
        else if (e.key === 'Home') cible = 0;
        else if (e.key === 'End') cible = epoques.length - 1;
        if (cible !== null) { e.preventDefault(); aller(cible); }
    });
    if ('IntersectionObserver' in window) {
        const vigie = new IntersectionObserver((entrees) => {
            entrees.forEach((en) => { if (en.isIntersecting) marquer(epoques.indexOf(en.target)); });
        }, { root: piste, threshold: 0.7 });
        epoques.forEach((e) => vigie.observe(e));
    }
    marquer(0);
}

function lierAnnees(bloc) {
    const onglets = Array.from(bloc.querySelectorAll('[role="tab"]'));
    if (!onglets.length) return;
    const fiches = onglets.map((t) => document.getElementById(t.getAttribute('aria-controls')));
    if (fiches.some((f) => !f)) return;
    const bande = bloc.querySelector('[data-frise-bande]');
    const precedent = bloc.querySelector('[data-frise-precedent]');
    const suivant = bloc.querySelector('[data-frise-suivant]');
    let courant = Math.max(0, onglets.findIndex((t) => t.getAttribute('aria-selected') === 'true'));

    const scene = bloc.querySelector('[data-frise-scene]');
    const fiche = bloc.querySelector('[data-frise-fiche]');
    // la fiche se place sous l'onglet courant tant que la bande tient en entier (sinon elle reste centrée)
    const placer = () => {
        if (!scene || !fiche) return;
        let dx = 0;
        if (!bande || bande.scrollWidth <= bande.clientWidth + 1) {
            const r = onglets[courant].getBoundingClientRect();
            const c = scene.getBoundingClientRect();
            const marge = parseFloat(getComputedStyle(scene).paddingLeft) || 0;
            const max = Math.max(0, (c.width - 2 * marge - fiche.offsetWidth) / 2);
            dx = Math.max(-max, Math.min(max, r.left + r.width / 2 - (c.left + c.width / 2)));
        }
        fiche.style.setProperty('--frise-dx', dx.toFixed(1) + 'px');
    };
    const montrer = (i) => {
        if (!bande || bande.scrollWidth <= bande.clientWidth + 1) return;
        const li = onglets[i].parentNode;
        bande.scrollTo({ left: li.offsetLeft - (bande.clientWidth - li.offsetWidth) / 2, behavior: comportement() });
    };
    const choisir = (i, focus) => {
        i = Math.max(0, Math.min(onglets.length - 1, i));
        courant = i;
        onglets.forEach((t, k) => {
            const actif = k === i;
            t.setAttribute('aria-selected', String(actif));
            t.tabIndex = actif ? 0 : -1;
            fiches[k].hidden = !actif;
        });
        if (precedent) precedent.setAttribute('aria-disabled', String(i === 0));
        if (suivant) suivant.setAttribute('aria-disabled', String(i === onglets.length - 1));
        if (focus) onglets[i].focus({ preventScroll: true });
        montrer(i);
        placer();
    };
    window.addEventListener('resize', placer, { passive: true });
    onglets.forEach((t, k) => {
        t.addEventListener('click', (e) => { e.preventDefault(); choisir(k); });
        t.addEventListener('keydown', (e) => {
            let cible = null;
            if (e.key === 'ArrowRight') cible = courant + 1;
            else if (e.key === 'ArrowLeft') cible = courant - 1;
            else if (e.key === 'Home') cible = 0;
            else if (e.key === 'End') cible = onglets.length - 1;
            if (cible !== null) { e.preventDefault(); choisir(cible, true); }
        });
    });
    if (precedent) precedent.addEventListener('click', () => { if (precedent.getAttribute('aria-disabled') !== 'true') choisir(courant - 1); });
    if (suivant) suivant.addEventListener('click', () => { if (suivant.getAttribute('aria-disabled') !== 'true') choisir(courant + 1); });
    bloc.setAttribute('data-frise-actif', '');
    choisir(courant);
}

export function initFrises(racine = document) {
    racine.querySelectorAll('[data-frise]').forEach((bloc) => {
        if (bloc.dataset.lie) return;
        bloc.dataset.lie = '1';
        if (bloc.dataset.frise === 'epoques') lierEpoques(bloc);
        else if (bloc.dataset.frise === 'annees') lierAnnees(bloc);
    });
}

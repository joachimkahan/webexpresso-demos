/* Matières, version nuancier (LOT-151) : chaque échantillon du plateau est un bouton aria-pressed ; le choisir le met au premier plan (feuille)
   et montre sa fiche à côté (une seule visible, les autres inertes). Flèches, Début et Fin passent d'un échantillon à l'autre (focus mobile :
   seul l'échantillon choisi est dans l'ordre de tabulation). Dans la rangée du téléphone, l'échantillon choisi vient au centre. Pose is-pret :
   sans elle, la feuille montre toutes les matières en liste. */
export function init(section) {
    const plateau = section.querySelector('.materials-nuancier-plateau');
    const boutons = [...section.querySelectorAll('.materials-nuancier-echantillon')];
    if (!plateau || !boutons.length) return;
    const fiches = boutons.map((b) => section.querySelector('#' + CSS.escape(b.getAttribute('aria-controls') || '')));
    const reduit = matchMedia('(prefers-reduced-motion: reduce)');
    const large = matchMedia('(min-width: 1024px)');

    function choisir(i, centrer) {
        boutons.forEach((b, k) => {
            const actif = k === i;
            b.setAttribute('aria-pressed', actif ? 'true' : 'false');
            b.tabIndex = actif ? 0 : -1;
            const fiche = fiches[k];
            if (!fiche) return;
            fiche.classList.toggle('est-active', actif);
            fiche.inert = !actif;
        });
        if (centrer && !large.matches) {
            const place = boutons[i].parentElement;
            const gauche = place.offsetLeft - (plateau.clientWidth - place.offsetWidth) / 2;
            plateau.scrollTo({ left: Math.max(0, gauche), behavior: reduit.matches ? 'auto' : 'smooth' });
        }
    }

    boutons.forEach((b, i) => b.addEventListener('click', () => choisir(i, true)));
    plateau.addEventListener('keydown', (e) => {
        const k = boutons.indexOf(document.activeElement);
        if (k < 0) return;
        const n = boutons.length;
        const cible = { ArrowRight: (k + 1) % n, ArrowDown: (k + 1) % n, ArrowLeft: (k - 1 + n) % n, ArrowUp: (k - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
        if (cible === undefined) return;
        e.preventDefault();
        boutons[cible].focus({ preventScroll: true });
        choisir(cible, true);
    });

    section.classList.add('is-pret');
    choisir(Math.max(0, boutons.findIndex((b) => b.getAttribute('aria-pressed') === 'true')), false);
}

/* Pied de page, version footer-registre (LOT-154) : marque le jour courant de la table des horaires (heure du site, ?maintenant= respecté,
   texte caché pour les lecteurs d'écran) et trace le dessin une seule fois à l'approche. Sans script, la table reste complète. */
import { heureDuSite } from '../horaires.js';

export function init(pied) {
    const table = pied.querySelector('.reg-semaine');
    if (table) {
        let fuseau = 'Europe/Paris';
        try {
            fuseau = JSON.parse(table.dataset.horairesDonnees).fuseau || fuseau;
        } catch (erreur) { /* repli : fuseau du site par défaut */ }
        const jour = heureDuSite(fuseau, new URLSearchParams(window.location.search).get('maintenant')).jour;
        const ligne = table.querySelector(`tr[data-jour="${jour}"]`);
        if (ligne) {
            ligne.classList.add('reg-jour-courant');
            const mot = document.createElement('span');
            mot.className = 'reg-hors-ecran';
            mot.textContent = ` (${table.dataset.aujourdhui})`;
            ligne.querySelector('th').append(mot);
        }
    }

    const dessin = pied.querySelector('.reg-dessin');
    const sansMouvement = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        || document.documentElement.dataset.mouvement === 'aucun';
    if (!dessin || sansMouvement || !('IntersectionObserver' in window)) return;
    dessin.classList.add('reg-attend');
    const observateur = new IntersectionObserver((entrees) => {
        if (!entrees[0].isIntersecting) return;
        dessin.classList.add('reg-vu');
        observateur.disconnect();
    }, { threshold: 0.35 });
    // on observe le cadre du dessin, jamais le dessin rogné par clip-path (Chrome le compterait comme invisible)
    observateur.observe(dessin.parentElement);
}

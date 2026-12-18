/**
 * actions.js : un seul écouteur de clic pour tout le site, par délégation.
 * Un élément déclare son action par data-action="nom" ; les modules enregistrent leurs actions avec action().
 * Remplace les gestionnaires onclick écrits dans le HTML (C-028).
 */

const gestionnaires = new Map();

export function action(nom, fonction) {
    gestionnaires.set(nom, fonction);
}

export function initActions() {
    document.addEventListener('click', (evenement) => {
        const cible = evenement.target instanceof Element ? evenement.target : null;
        if (!cible) return;
        const porteur = cible.closest('[data-action]');
        if (!porteur) return;
        // Un lien ou un bouton sans action propre, posé dans une carte cliquable, garde son comportement natif
        const interactif = cible.closest('a[href], button');
        if (interactif && interactif !== porteur && !interactif.hasAttribute('data-action') && porteur.contains(interactif)) return;
        const fonction = gestionnaires.get(porteur.dataset.action);
        if (!fonction) return;
        if (fonction(porteur, evenement) !== false) evenement.preventDefault();
    });
    // Une carte cliquable (div) se commande aussi au clavier
    document.addEventListener('keydown', (evenement) => {
        if (evenement.key !== 'Enter' && evenement.key !== ' ') return;
        const cible = evenement.target;
        if (cible instanceof Element && cible.matches('[data-action][role="button"]')) {
            evenement.preventDefault();
            cible.click();
        }
    });
}

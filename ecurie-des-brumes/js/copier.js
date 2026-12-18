/**
 * copier.js : boutons « Copier » (LOT-91 pour l'adresse, LOT-88 pour le numéro et l'adresse électronique ; M21-050). Copie data-texte
 * dans le presse-papiers, annonce data-fait dans la zone d'état voisine (role="status") et pose data-etat="copie" deux secondes : le
 * CSS montre alors le libellé « Copié », empilé avec « Copier » dans la même cellule (aucun saut de largeur). Sans presse-papiers
 * (page hors HTTPS), le bouton ne fait rien : le texte reste lisible et sélectionnable à côté.
 */
import { action } from './actions.js';

const minuteries = new WeakMap();

export function initCopier() {
    action('copier', (bouton) => {
        if (!navigator.clipboard) return false;
        navigator.clipboard.writeText(bouton.dataset.texte || '').then(() => {
            const etat = bouton.parentElement?.querySelector('.copie-etat');
            if (etat) {
                // vidée puis remplie : une seconde copie est annoncée de nouveau
                etat.textContent = '';
                requestAnimationFrame(() => { etat.textContent = bouton.dataset.fait || ''; });
            }
            bouton.dataset.etat = 'copie';
            clearTimeout(minuteries.get(bouton));
            minuteries.set(bouton, setTimeout(() => { delete bouton.dataset.etat; }, 2000));
        }, () => {});
        return true;
    });
}

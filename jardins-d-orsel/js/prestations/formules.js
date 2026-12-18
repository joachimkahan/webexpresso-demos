/* Prestations, version « formules » (LOT-146) : les lignes se déplient par <details> natif (rien à écrire) ; le script ajoute seulement
   la touche Échap, qui referme la ligne ouverte et rend le focus à son titre. */
export function init(section) {
    section.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return;
        const detail = e.target.closest && e.target.closest('details.fm-detail');
        if (!detail || !detail.open) return;
        detail.open = false;
        detail.querySelector('summary').focus();
    });
}

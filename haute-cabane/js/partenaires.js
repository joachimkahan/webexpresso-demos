/* Partenaires (LOT-150) : charge le module de chaque version interactive du bloc, à l'approche du bloc.
   Chaque module src/js/partenaires/<version>.js exporte init(section) ; les chemins sont écrits en clair (contrôle scripts_charges). Sans JavaScript, tout le contenu reste lisible. */
const MODULES = {
  'grille': () => import('./partenaires/grille.js'),
  'travaux': () => import('./partenaires/travaux.js'),
};

export function initPartenaires() {
  document.querySelectorAll('[data-partenaires]').forEach((section) => {
    const version = section.getAttribute('data-partenaires');
    if (!MODULES[version] || section.dataset.partenairesPret) return;
    section.dataset.partenairesPret = '1';
    MODULES[version]().then((m) => m.init(section)).catch(() => {});
  });
}

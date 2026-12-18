/* Comparaisons (LOT-150) : charge le module de chaque version interactive du bloc, à l'approche du bloc.
   Chaque module src/js/comparaisons/<version>.js exporte init(section) ; les chemins sont écrits en clair (contrôle scripts_charges). Sans JavaScript, tout le contenu reste lisible. */
const MODULES = {
  'hublot': () => import('./comparaisons/hublot.js'),
  'plein-cadre': () => import('./comparaisons/plein-cadre.js'),
  'annotations': () => import('./comparaisons/annotations.js'),
};

export function initComparaisons() {
  document.querySelectorAll('[data-comparaison]').forEach((section) => {
    const version = section.getAttribute('data-comparaison');
    if (!MODULES[version] || section.dataset.comparaisonPret) return;
    section.dataset.comparaisonPret = '1';
    MODULES[version]().then((m) => m.init(section)).catch(() => {});
  });
}

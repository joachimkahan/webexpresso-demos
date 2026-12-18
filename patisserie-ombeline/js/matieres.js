/* Matières (LOT-151) : charge le module de chaque version interactive du bloc, à l'approche du bloc.
   Chaque module src/js/matieres/<version>.js exporte init(section) ; les chemins sont écrits en clair (contrôle scripts_charges). Sans JavaScript, tout le contenu reste lisible. */
const MODULES = {
  'nuancier': () => import('./matieres/nuancier.js'),
  'loupe': () => import('./matieres/loupe.js'),
  'teintier': () => import('./matieres/teintier.js'),
};

export function initMatieres() {
  document.querySelectorAll('[data-matieres]').forEach((section) => {
    const version = section.getAttribute('data-matieres');
    if (!MODULES[version] || section.dataset.matieresPret) return;
    section.dataset.matieresPret = '1';
    MODULES[version]().then((m) => m.init(section)).catch(() => {});
  });
}

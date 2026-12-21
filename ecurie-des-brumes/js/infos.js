/* Infos pratiques (LOT-152) : charge le module de chaque version du bloc, à l'approche du bloc.
   Chaque module src/js/infos/<version>.js exporte init(section) ; les chemins sont écrits en clair (contrôle scripts_charges). Sans JavaScript, tout le contenu reste lisible. */
const MODULES = {
  'trace': () => import('./infos/trace.js'),
  'aquarelle': () => import('./infos/aquarelle.js'),
  'reperes': () => import('./infos/reperes.js'),
  'vivant': () => import('./infos/vivant.js'),
  'lieux': () => import('./infos/lieux.js'),
  'bon': () => import('./infos/bon.js'),
  'visite': () => import('./infos/visite.js'),
  'panneau': () => import('./infos/panneau.js'),
  'depliant': () => import('./infos/depliant.js')
};

export function initInfos() {
  document.querySelectorAll('[data-infos]').forEach((section) => {
    const version = section.getAttribute('data-infos');
    if (!MODULES[version] || section.dataset.versionPrete) return;
    section.dataset.versionPrete = '1';
    MODULES[version]().then((m) => m.init(section)).catch(() => {});
  });
}

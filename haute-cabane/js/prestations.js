/* Prestations (LOT-146) : charge le module de chaque version interactive du bloc services, à l'approche du bloc.
   Chaque module src/js/prestations/<version>.js exporte init(section) ; les chemins sont écrits en clair (contrôle scripts_charges). Sans JavaScript, toutes les prestations restent lisibles. */
const MODULES = {
  fiche: () => import('./prestations/fiche.js'),
  defile: () => import('./prestations/defile.js'),
  affiche: () => import('./prestations/affiche.js'),
  formules: () => import('./prestations/formules.js'),
  stages: () => import('./prestations/stages.js'),
  inventaire: () => import('./prestations/inventaire.js'),
  bascule: () => import('./prestations/bascule.js'),
  estimation: () => import('./prestations/estimation.js'),
  note: () => import('./prestations/note.js'),
};

export function initPrestations() {
  document.querySelectorAll('[data-prestations]').forEach((section) => {
    const version = section.dataset.prestations;
    if (!MODULES[version] || section.dataset.prestationsPret) return;
    section.dataset.prestationsPret = '1';
    MODULES[version]().then((m) => m.init(section)).catch(() => {});
  });
}

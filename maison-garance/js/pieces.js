/* Pièces de la planche (LOT-151) : charge le module de chaque version interactive du bloc documents, à l'approche du bloc.
   Chaque module src/js/pieces/<version>.js exporte init(section) ; les chemins sont écrits en clair (contrôle scripts_charges). Sans JavaScript, tout le contenu reste lisible.
   La visionneuse de la version default (documents.js, action déléguée data-action="piece") ne se charge pas sur ces sections. */
const MODULES = {
  'archives': () => import('./pieces/archives.js'),
  'etabli': () => import('./pieces/etabli.js'),
};

export function initPieces() {
  document.querySelectorAll('[data-pieces]').forEach((section) => {
    const version = section.getAttribute('data-pieces');
    if (!MODULES[version] || section.dataset.piecesPret) return;
    section.dataset.piecesPret = '1';
    MODULES[version]().then((m) => m.init(section)).catch(() => {});
  });
}
